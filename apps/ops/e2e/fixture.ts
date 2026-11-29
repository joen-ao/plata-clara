import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import postgres from 'postgres';
import { TWIN_CASE } from './helpers';

const GEMELA = '10000000-0000-4000-8000-000000000002';
const HOLD = '14000000-0000-4000-8000-000000000002';
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R>>\n%% DOCUMENTO FICTICIO - Plata Clara demo\n',
);

const PATH = `${GEMELA}/e2e-factura.pdf`;
const storage = () =>
  createClient(process.env['SUPABASE_URL'] ?? '', process.env['SUPABASE_SERVICE_ROLE_KEY'] ?? '', { auth: { persistSession: false } }).storage.from('documents');

/** El reset de la demo borra filas, no archivos. */
export const removeRichCaseFile = () => storage().remove([PATH]);

/** Caso con todo lo que dejan F1/F2/IA. 100 % ficticio y solo en Supabase local (playwright.config lo exige). */
export async function seedRichCase(): Promise<void> {
  const up = await storage().upload(PATH, PDF, { contentType: 'application/pdf', upsert: true });
  if (up.error) throw up.error;

  const sql = postgres(process.env['DATABASE_URL'] ?? '', { max: 1, prepare: false, onnotice: () => undefined });
  try {
    const extraction = {
      doc_kind: 'invoice', payer_name: 'Brightline Studio LLC', payer_country: 'US', beneficiary_name: 'Yorgelis', amount: 405, currency: 'USD',
      periodicity: null, issue_date: '2026-11-25', valid_from: null, valid_to: null, period_label: '2026-11',
      field_confidence: { amount: 'high', payer_name: 'low' }, injection_suspected: true,
    };
    await sql.begin(async (tx) => {
      const [doc] = await tx`insert into public.documents (user_id, storage_path, mime, sha256, kind, extraction, extraction_status, injection_suspected, linked_hold_id)
        values (${GEMELA}, ${PATH}, 'application/pdf', ${createHash('sha256').update(PDF).digest('hex')}, 'invoice', ${tx.json(extraction)}, 'done', true, ${HOLD}) returning id`;
      const [source] = await tx`insert into public.income_sources (user_id, type, payer_name, payer_country, amount_expected, periodicity, valid_from, source_document_id)
        values (${GEMELA}, 'client', 'Brightline Studio LLC', 'US', 450, 'monthly', '2026-06-01', ${String(doc?.['id'])}) returning id`;
      await tx`insert into public.income_sources (user_id, type, payer_name, payer_country, relationship, purpose, amount_expected, periodicity, declaration_transcript)
        values (${GEMELA}, 'family', 'Luis Rivas', 'CL', 'sibling', 'rent', 100, 'monthly', 'Mi hermano me manda desde Chile para el arriendo')`;
      await tx`insert into public.trusted_contacts (user_id, income_source_id, name, name_normalized, country, origin)
        values (${GEMELA}, ${String(source?.['id'])}, 'Brightline Studio LLC', 'brightline studio', 'US', 'file')`;
      await tx`update public.cases set
          declaration_ref = ${String(source?.['id'])},
          user_note = 'Es la factura que tengo a mano, la otra la mando si hace falta.',
          matches = ${tx.json([
            { field: 'NAME', doc_value: 'Brightline Studio LLC', movement_value: 'Brightline Studio LLC' },
            { field: 'PERIOD', doc_value: '2026-11', movement_value: '2026-11' },
          ])},
          discrepancies = ${tx.json([
            { code: 'AMOUNT', doc_value: { value: 405, currency: 'USD' }, movement_value: { value: 450, currency: 'USD' }, user_acknowledged: true },
          ])},
          ai_summary = ${tx.json({
            summary: 'Se recibió una factura de Brightline Studio LLC de noviembre de 2026. El nombre y el periodo coinciden con el pago. El monto del documento (US$405) no coincide con el del pago (US$450).',
            checklist: [
              { item: 'Nombre del pagador', status: 'ok' },
              { item: 'Periodo de la factura', status: 'ok' },
              { item: 'Monto de la factura contra el pago', status: 'check' },
            ],
            noted_injection: true,
          })}
        where id = ${TWIN_CASE}`;
      await tx`insert into public.case_events (case_id, actor_type, event_type, payload, model, latency_ms, input_tokens, output_tokens, cache_hit)
        values (${TWIN_CASE}, 'system', 'coherence_checked', '{}', null, null, null, null, null),
               (${TWIN_CASE}, 'ai', 'ai_summary', '{}', 'modelo-de-prueba', 12, 900, 180, true)`;
    });
  } finally {
    await sql.end();
  }
}

const withDb = async (fn: (sql: postgres.Sql) => Promise<unknown>) => {
  const sql = postgres(process.env['DATABASE_URL'] ?? '', { max: 1, prepare: false, onnotice: () => undefined });
  try {
    await fn(sql);
  } finally {
    await sql.end();
  }
};

/** La gemela responde a "pedir más" con el documento que ya tenía: mismo camino que la app (submit_case). */
export const resubmitTwin = () =>
  withDb(async (sql) => {
    const [r] = await sql`select public.submit_case(${GEMELA}, ${HOLD}, array(select id from public.documents where linked_hold_id = ${HOLD}), null) as r`;
    if ((r?.['r'] as { ok: boolean }).ok !== true) throw new Error('submit_case');
  });

/** Contacto que agrega la usuaria desde un pago, suelto o sobre una fuente ya aceptada. */
export const addLooseContact = (name: string, payer: string | null) =>
  withDb(
    (sql) => sql`insert into public.trusted_contacts (user_id, income_source_id, name, name_normalized, country, origin)
      values (${GEMELA}, (select id from public.income_sources where user_id = ${GEMELA} and payer_name = ${payer} and status = 'accepted'),
        ${name}, ${name.toLowerCase()}, 'US', 'unexpected_payer')`,
  );
