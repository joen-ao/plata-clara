import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AccountCurrency, mobile, Uuid, type IncomeExtraction } from '@plata-clara/core';
import { MAX_DOCUMENT_BYTES, type DocumentMime } from '@plata-clara/ai';
import { aiFor } from './audit';
import { readDocuments, saveExtraction, type DocumentRow } from './console-fns';
import { DbError, first, insertDocument } from './db';
import { MobileHttpError, notFound } from './errors';
import type { MobileUser, UserDb } from './session';

const BUCKET = 'documents';
const EXT: Record<DocumentMime, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };
const MAX_PDF_PAGES = 5;

// La lectura de la IA no es legible con el JWT de la usuaria: la pide el servidor con el id de la sesión.
export const ownDocuments = (user: MobileUser, ids: readonly string[]): Promise<DocumentRow[]> => readDocuments(user.id, { ids });
export const documentsOfHold = (user: MobileUser, holdId: string): Promise<DocumentRow[]> => readDocuments(user.id, { holdId });

const UploadRow = z.object({ id: Uuid, storage_path: z.string(), sha256: z.string(), extraction_status: z.enum(['pending', 'done', 'failed']) });
const bySha = async (user: MobileUser, sha256: string) =>
  first(
    UploadRow,
    await user.db.from('document_public_view').select('id, storage_path, sha256, extraction_status').eq('user_id', user.id).eq('sha256', sha256).limit(1),
  );

const sha256Of = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

/** Bytes del objeto con el JWT de la usuaria; `null` si no existe. Otro fallo lanza. */
async function download(db: UserDb, path: string): Promise<Uint8Array | null> {
  const { data, error } = await db.storage.from(BUCKET).download(path);
  if (data) return new Uint8Array(await data.arrayBuffer());
  const status = (error as { status?: number } | null)?.status;
  if (status === 400 || status === 404) return null;
  throw new DbError('STORAGE');
}

/**
 * Registra el documento y entrega una URL de subida de un solo archivo. `signed_url: null` = los bytes ya están.
 * Cubre el reinicio de la demo: la fila se borra, el objeto sigue, y aquí se reutiliza tras comprobar su hash.
 * Nunca hay upsert: unos bytes que no corresponden se borran (solo si el documento no se ha leído) y se suben de nuevo.
 */
export async function uploadUrl(user: MobileUser, body: z.output<typeof mobile.UploadUrlReq>) {
  let doc = await bySha(user, body.sha256);
  if (!doc) {
    const id = randomUUID();
    const storage_path = `${user.id}/${body.sha256}.${EXT[body.mime]}`;
    const { error } = await insertDocument(user.db, { id, user_id: user.id, storage_path, mime: body.mime, sha256: body.sha256, kind: body.kind });
    // 23505: otra petición de la misma usuaria ganó la carrera.
    if (error && error.code !== '23505') throw new DbError(error.code);
    doc = await bySha(user, body.sha256);
  }
  if (!doc) throw new DbError('NO_ROW');
  const uploaded = (signed_url: string | null) => ({ document_id: doc.id, signed_url, already_exists: signed_url === null });
  if (doc.extraction_status === 'done') return uploaded(null);

  const bucket = user.db.storage.from(BUCKET);
  const bytes = await download(user.db, doc.storage_path);
  if (bytes && sha256Of(bytes) === doc.sha256) return uploaded(null);
  if (bytes) {
    const { data, error } = await bucket.remove([doc.storage_path]);
    if (error || data.length === 0) throw new MobileHttpError(409);
  }
  const signed = await bucket.createSignedUploadUrl(doc.storage_path);
  if (signed.error) throw new DbError('STORAGE');
  return uploaded(signed.data.signedUrl);
}

/** Mejor esfuerzo: los PDF con objetos comprimidos pueden no declarar sus páginas en claro. */
export function pdfPages(bytes: Uint8Array): number {
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('latin1');
  const pages = text.match(/\/Type\s*\/Page(?![A-Za-z])/g)?.length ?? 0;
  const counts = [...text.matchAll(/\/Count\s+(\d{1,6})/g)].map((m) => Number(m[1]));
  return Math.max(pages, ...counts, 0);
}

/** Lo que ve la persona. Todo campo dudoso o ausente queda en `incomplete`: nada se da por bueno. */
export function toPublicExtraction(e: IncomeExtraction): z.input<typeof mobile.ExtractionPublic> {
  const currency = AccountCurrency.safeParse(e.currency?.toUpperCase());
  const shown = { ...e, currency: currency.success ? currency.data : null };
  return {
    doc_kind: shown.doc_kind,
    payer_name: shown.payer_name,
    payer_country: shown.payer_country,
    amount: shown.amount,
    currency: shown.currency,
    periodicity: shown.periodicity,
    issue_date: shown.issue_date,
    valid_from: shown.valid_from,
    valid_to: shown.valid_to,
    period_label: shown.period_label,
    incomplete: mobile.ExtractionField.options.filter(
      (f) => shown[f] === null || shown.injection_suspected || shown.field_confidence[f] === 'low',
    ),
  };
}

type ExtractRes = z.input<typeof mobile.ExtractRes>;
const FAILED: ExtractRes = { status: 'failed', extraction: null, message_id: 'MSG_FILE_UNREADABLE' };
const done = (e: IncomeExtraction): ExtractRes => ({ status: 'done', extraction: toPublicExtraction(e), message_id: 'MSG_FILE_REVIEW' });

export async function extract(user: MobileUser, documentId: string): Promise<ExtractRes> {
  const [doc] = await ownDocuments(user, [documentId]);
  if (!doc) throw notFound();
  if (doc.extraction_status === 'done' && doc.extraction) return done(doc.extraction);
  // La ruta la escribió la usuaria (insert propio): solo vale la que corresponde a su hash.
  if (doc.storage_path !== `${user.id}/${doc.sha256}.${EXT[doc.mime]}`) throw new MobileHttpError(422);
  const bytes = await download(user.db, doc.storage_path);
  if (!bytes) return FAILED;
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_DOCUMENT_BYTES) throw new MobileHttpError(422);
  // Los bytes tienen que ser los declarados; si no, no se leen ni se guarda nada.
  if (sha256Of(bytes) !== doc.sha256) throw new MobileHttpError(422);

  if (doc.mime === 'application/pdf' && pdfPages(bytes) > MAX_PDF_PAGES) {
    await saveExtraction(user.id, doc.id, null, null);
    return FAILED;
  }
  const ai = aiFor(user.id, 'document', doc.id);
  const result = await ai.extractDocument({ bytes, mime: doc.mime, kind: doc.kind });
  if (result.meta.reason === 'audit_failed') return FAILED;
  const saved = await saveExtraction(user.id, doc.id, result.extraction, ai.last());
  if (!saved.ok) {
    // Otra petición la leyó primero: vale la guardada.
    const [now] = saved.error === 'INVALID_STATE' ? await ownDocuments(user, [doc.id]) : [];
    if (now?.extraction) return done(now.extraction);
    throw new DbError(saved.error);
  }
  return result.status === 'done' ? done(result.extraction) : FAILED;
}
