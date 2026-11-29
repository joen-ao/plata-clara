import 'server-only';
import { z } from 'zod';
import { BeloErrorCode, DocKind, IncomeExtraction, Uuid } from '@plata-clara/core';
import type { AiAuditRecord, AiCaseSummary, CaseInput } from '@plata-clara/ai';
import { consoleSql } from '../server/console-db';

// Rol `pc_console`: no lee tablas, solo ejecuta estas funciones acotadas a una usuaria de la sesión.
// Todo el JSON viaja como texto y se convierte en SQL, para que postgres.js no lo serialice dos veces.
const Done = z.union([z.looseObject({ ok: z.literal(true) }), z.object({ ok: z.literal(false), error: BeloErrorCode })]);
const json = (v: unknown) => (v === null ? null : JSON.stringify(v));

const DocumentRow = z.object({
  id: Uuid,
  storage_path: z.string(),
  mime: z.enum(['image/jpeg', 'image/png', 'application/pdf']),
  sha256: z.string(),
  kind: DocKind,
  extraction: IncomeExtraction.nullable(),
  extraction_status: z.enum(['pending', 'done', 'failed']),
  linked_hold_id: Uuid.nullable(),
});
export type DocumentRow = z.infer<typeof DocumentRow>;

/** Documentos de la usuaria de la sesión, con la lectura completa. No sale hacia la app tal cual. */
export async function readDocuments(userId: string, q: { ids: readonly string[] } | { holdId: string }): Promise<DocumentRow[]> {
  const ids = 'ids' in q ? [...q.ids] : [];
  const list = await consoleSql()`select * from public.mobile_documents(${userId}, ${ids}::uuid[], ${'holdId' in q ? q.holdId : null})`;
  return z.array(DocumentRow).parse([...list]);
}

export async function saveExtraction(userId: string, documentId: string, extraction: IncomeExtraction | null, ai: AiAuditRecord | null) {
  const [r] = await consoleSql()`select public.save_document_extraction(${userId}, ${documentId}, ${extraction ? 'done' : 'failed'},
    ${json(extraction)}::text::jsonb, ${ai?.model ?? null}, ${ai?.prompt_version ?? null}) as res`;
  return Done.parse(r?.['res']);
}

export async function trustedContactNames(userId: string): Promise<string[]> {
  const list = await consoleSql()`select public.trusted_contact_names(${userId}) as name`;
  return list.map((r) => z.string().parse(r['name']));
}

export async function linkMovementSource(userId: string, movementId: string, sourceId: string): Promise<boolean> {
  const [r] = await consoleSql()`select public.link_movement_source(${userId}, ${movementId}, ${sourceId}) as res`;
  return z.boolean().parse(r?.['res']);
}

const Recorded = z.union([
  z.object({ ok: z.literal(true), discrepancies: z.array(z.unknown()), user_note: z.string().nullable() }),
  z.object({ ok: z.literal(false), error: BeloErrorCode }),
]);
export async function recordCaseSubmission(i: {
  userId: string;
  caseId: string;
  matches: CaseInput['matches'];
  discrepancies: CaseInput['discrepancies'];
  checks: { document_id: string; result: string }[];
  userNote: string | null;
}) {
  const [r] = await consoleSql()`select public.record_case_submission(${i.userId}, ${i.caseId}, ${json(i.matches)}::text::jsonb,
    ${json(i.discrepancies)}::text::jsonb, ${json(i.checks)}::text::jsonb, ${i.userNote}) as res`;
  return Recorded.parse(r?.['res']);
}

export async function saveCaseSummary(userId: string, caseId: string, summary: AiCaseSummary | null, ai: AiAuditRecord): Promise<boolean> {
  const payload = { origin: ai.origin, outcome: ai.outcome, prompt_version: ai.prompt_version };
  const [r] = await consoleSql()`select public.save_case_summary(${userId}, ${caseId}, ${json(summary)}::text::jsonb, ${ai.model},
    ${ai.latency_ms}, ${ai.input_tokens}, ${ai.output_tokens}, ${ai.cache_hit}, ${json(payload)}::text::jsonb) as res`;
  return z.boolean().parse(r?.['res']);
}

export async function issueExplainToken(userId: string, verificationId: string, text: string): Promise<string | null> {
  const [r] = await consoleSql()`select public.issue_explain_token(${userId}, ${verificationId}, ${text}) as res`;
  return Uuid.nullable().parse(r?.['res']);
}

export async function consumeExplainToken(userId: string, token: string) {
  const [r] = await consoleSql()`select public.consume_explain_token(${userId}, ${token}) as res`;
  return z.object({ verification_id: Uuid, text: z.string() }).nullable().parse(r?.['res']);
}

const Preview = z.union([
  z.object({ ok: z.literal(true), transfer_id: Uuid, expires_at: z.string().transform((s) => new Date(s).toISOString()) }),
  z.object({ ok: z.literal(false), error: z.enum(['INVALID_INPUT', 'INVALID_STATE', 'NOT_FOUND']) }),
]);
export async function createRemittancePreview(i: {
  userId: string; previewId: string; amount: number; rate: number; fee: number; trm: { value: number; date: string } | null; expiresAt: string;
}) {
  const [r] = await consoleSql()`select public.create_remittance_preview(${i.userId}, ${i.previewId}, ${i.amount}, ${i.rate}, ${i.fee},
    ${i.trm?.value ?? null}, ${i.trm?.date ?? null}, ${i.expiresAt}) as res`;
  return Preview.parse(r?.['res']);
}
