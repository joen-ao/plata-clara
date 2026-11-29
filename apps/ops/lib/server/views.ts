import 'server-only';
import { z } from 'zod';
import { DocKind, IncomeSourceStatus, IncomeType, Periodicity, Purpose, Relationship } from '@plata-clara/core';
import type { DocumentView, IncomeSourceView } from '../schemas';
import { HttpError } from './http';
import type { Supabase } from './supabase';

/** Falla cerrado: un error de PostgREST nunca se trata como "no hay datos". */
export function rows<S extends z.ZodType>(schema: S, res: { data: unknown; error: unknown }): z.output<S>[] {
  if (res.error) throw new HttpError(500, 'INTERNAL');
  return z.array(schema).parse(res.data);
}

export const SOURCE_COLUMNS =
  'id, user_id, type, payer_name, payer_country, relationship, purpose, amount_expected, currency, periodicity, valid_from, valid_to, status, declaration_transcript, source_document_id, created_at';

export const SourceRow = z.object({
  id: z.string(),
  user_id: z.string(),
  type: IncomeType,
  payer_name: z.string(),
  payer_country: z.string().nullable(),
  relationship: Relationship.nullable(),
  purpose: Purpose.nullable(),
  amount_expected: z.number().nullable(),
  currency: z.enum(['USD', 'COP']),
  periodicity: Periodicity,
  valid_from: z.string().nullable(),
  valid_to: z.string().nullable(),
  status: IncomeSourceStatus,
  declaration_transcript: z.string().nullable(),
  source_document_id: z.string().nullable(),
  created_at: z.string(),
});
export const toSourceView = ({ user_id: _u, source_document_id: _d, ...s }: z.infer<typeof SourceRow>): IncomeSourceView => s;

export const DOC_COLUMNS =
  'id, storage_path, mime, kind, extraction, extraction_status, injection_suspected, linked_income_source_id, linked_hold_id, created_at';

export const DocRow = z.object({
  id: z.string(),
  storage_path: z.string(),
  mime: z.enum(['image/jpeg', 'image/png', 'application/pdf']),
  kind: DocKind,
  extraction: z.record(z.string(), z.unknown()).nullable(),
  extraction_status: z.enum(['pending', 'done', 'failed']),
  injection_suspected: z.boolean(),
  linked_income_source_id: z.string().nullable(),
  linked_hold_id: z.string().nullable(),
  created_at: z.string(),
});

export const SIGNED_URL_TTL_S = 60;

/** `storage_path` no sale de aquí: el navegador solo conoce el id. */
export const toDocumentView = ({ storage_path: _p, linked_hold_id: _h, linked_income_source_id: _s, ...d }: z.infer<typeof DocRow>): DocumentView => d;

/** Firma en el momento de abrir, con la sesión del analista (RLS de Storage), no con service role. */
export async function signDocument(db: Supabase, id: string): Promise<string> {
  const [doc] = rows(z.object({ storage_path: z.string() }), await db.from('documents').select('storage_path').eq('id', id).limit(1));
  if (!doc) throw new HttpError(404, 'NOT_FOUND');
  const { data, error } = await db.storage.from('documents').createSignedUrl(doc.storage_path, SIGNED_URL_TTL_S);
  if (error) throw new HttpError(404, 'NOT_FOUND');
  return data.signedUrl;
}
