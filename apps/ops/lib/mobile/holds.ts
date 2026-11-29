import 'server-only';
import { z } from 'zod';
import type { CaseInput } from '@plata-clara/ai';
import { AccountCurrency, BeloError, DocRequirement, HoldStatus, Iso2, Rail, Uuid, type HoldPublicView, type mobile } from '@plata-clara/core';
import { beloPort } from '../server/belo';
import { aiFor } from './audit';
import { background } from './background';
import { buildCaseInput, checkDocument, sourceFor, type CaseDoc, type CaseMovement, type DocCheck } from './case-input';
import { recordCaseSubmission, saveCaseSummary, type DocumentRow } from './console-fns';
import { first, rows } from './db';
import { documentsOfHold, ownDocuments } from './documents';
import { badRequest, conflict, notFound } from './errors';
import { contacts, incomeSources } from './expediente';
import type { MobileUser } from './session';

const HoldRow = z.object({
  id: Uuid, movement_id: Uuid, amount: z.number(), currency: AccountCurrency, public_category: z.literal('HOLD_CAT_SOURCE_OF_FUNDS'),
  required_docs: z.array(DocRequirement), status: HoldStatus, missing_item: DocRequirement.nullable(), eta_minutes: z.number().int(),
  created_at: z.string(), released_at: z.string().nullable(),
});
/** Columnas explícitas: si la vista creciera, nada nuevo viaja solo. */
const COLUMNS = 'id, movement_id, amount, currency, public_category, required_docs, status, missing_item, eta_minutes, created_at, released_at';
const toPublic = ({ amount, currency, ...h }: z.infer<typeof HoldRow>): HoldPublicView => ({ ...h, amount: { value: amount, currency } });

export async function listHolds(user: MobileUser): Promise<z.input<typeof mobile.HoldsRes>> {
  const list = rows(HoldRow, await user.db.from('hold_public_view').select(COLUMNS).order('created_at', { ascending: false }).order('id').limit(50));
  return { holds: list.map(toPublic) };
}

async function ownHold(user: MobileUser, id: string): Promise<HoldPublicView> {
  const h = first(HoldRow, await user.db.from('hold_public_view').select(COLUMNS).eq('id', id).limit(1));
  if (!h) throw notFound();
  return toPublic(h);
}

export async function holdDetail(user: MobileUser, id: string) {
  const hold = await ownHold(user, id);
  return { ...hold, timeline: await beloPort().getCaseTimeline(user.id, id) };
}

const MovementRow = z.object({
  id: Uuid, amount: z.number(), currency: AccountCurrency, counterparty_name: z.string(), counterparty_country: Iso2.nullable(),
  rail: Rail, income_source_id: Uuid.nullable(), occurred_at: z.string(),
});
async function ownMovement(user: MobileUser, id: string) {
  const m = first(
    MovementRow,
    await user.db.from('movements').select('id, amount, currency, counterparty_name, counterparty_country, rail, income_source_id, occurred_at')
      .eq('user_id', user.id).eq('id', id).limit(1),
  );
  if (!m) throw notFound();
  return m;
}

const toCaseDoc = (d: DocumentRow): CaseDoc => ({ id: d.id, kind: d.kind, extraction: d.extraction_status === 'done' ? d.extraction : null });
const acceptsDocs = (h: HoldPublicView) => h.status === 'awaiting_docs' || h.status === 'more_info';

export async function checkHoldDocument(user: MobileUser, holdId: string, documentId: string): Promise<z.input<typeof mobile.HoldDocumentRes>> {
  const [hold, [doc]] = await Promise.all([ownHold(user, holdId), ownDocuments(user, [documentId])]);
  if (!doc) throw notFound();
  if (!acceptsDocs(hold) || doc.extraction_status === 'pending' || (doc.linked_hold_id !== null && doc.linked_hold_id !== holdId)) throw conflict();
  const [movement, known] = await Promise.all([ownMovement(user, hold.movement_id), contacts(user)]);
  const { result, messages } = checkDocument(toCaseDoc(doc), movement, known);
  return { result, messages };
}

const MAX_DOCS = 5;
const MAX_ITEMS = 10;

/** Envío del caso. La nota no recibe respuesta: pregunte lo que pregunte, solo sale MSG_CASE_SENT. */
export async function submitHold(user: MobileUser, holdId: string, body: z.output<typeof mobile.HoldSubmitReq>): Promise<z.input<typeof mobile.HoldSubmitRes>> {
  const hold = await ownHold(user, holdId);
  const ids = [...new Set(body.document_ids)];
  const [submitted, earlier, movement, known, sources] = await Promise.all([
    ownDocuments(user, ids), documentsOfHold(user, holdId), ownMovement(user, hold.movement_id), contacts(user), incomeSources(user),
  ]);
  if (submitted.length !== ids.length) throw notFound();
  const declared = body.declaration_ref ? sources.find((s) => s.id === body.declaration_ref) : undefined;
  if (body.declaration_ref) {
    if (!declared) throw notFound();
    if (declared.type !== 'family') throw badRequest();
    // Devuelta para corregir: primero se corrige en el expediente.
    if (declared.status === 'needs_info') throw conflict();
  }
  if (!acceptsDocs(hold)) throw conflict();

  // Se recalcula todo en el servidor: lo que la app haya mostrado no cuenta. En un reenvío, los nuevos van primero.
  const ordered = ids.flatMap((id) => submitted.filter((d) => d.id === id));
  const all = [...ordered, ...earlier.filter((d) => !ids.includes(d.id))].slice(0, MAX_DOCS);
  const checks = all.map((d) => checkDocument(toCaseDoc(d), movement, known));
  const matches = checks.flatMap((c) => c.matches).slice(0, MAX_ITEMS);
  const discrepancies = checks
    .flatMap((c) => c.discrepancies.map((d) => ({ ...d, user_acknowledged: body.acknowledged_mismatch && ids.includes(c.doc.id) })))
    .slice(0, MAX_ITEMS);
  // Sin documentos vale su declaración familiar; si alcanza o no lo decide submit_case.
  const source = declared ?? sourceFor(movement, sources);
  const userNote = body.user_note?.trim() || null;

  const { case_id } = await beloPort().submitCaseDocs(user.id, {
    hold_id: holdId,
    document_refs: ids,
    ...(source ? { declaration_ref: source.id } : {}),
  });

  // Desde aquí el caso ya existe: un fallo al anotarlo no se le muestra como si no se hubiera enviado.
  try {
    const recorded = await record(user.id, case_id, checks.filter((c) => ids.includes(c.doc.id)), { matches, discrepancies, userNote });
    const input = buildCaseInput({ movement: movement satisfies CaseMovement, source, docs: all.map(toCaseDoc), matches, ...recorded });
    background('resumen del caso', () => summarize(user.id, case_id, input));
  } catch (e) {
    console.error('[mobile] caso sin anotar:', e instanceof Error ? e.name : 'desconocido');
  }
  return { status: 'submitted', message_id: 'MSG_CASE_SENT' };
}

async function record(
  userId: string,
  caseId: string,
  checks: DocCheck[],
  i: { matches: CaseInput['matches']; discrepancies: CaseInput['discrepancies']; userNote: string | null },
) {
  const args = { userId, caseId, ...i, checks: checks.map((c) => ({ document_id: c.doc.id, result: c.result })) };
  const r = await recordCaseSubmission(args).catch(() => recordCaseSubmission(args));
  if (!r.ok) throw new BeloError(r.error);
  return { discrepancies: r.discrepancies as CaseInput['discrepancies'], userNote: r.user_note };
}

/** Solo consola. Si la IA falla queda el evento y el analista decide con los datos. */
async function summarize(userId: string, caseId: string, input: CaseInput): Promise<void> {
  const ai = aiFor(userId, 'case', caseId);
  const { summary } = await ai.summarizeCase(input);
  const used = ai.last();
  if (used) await saveCaseSummary(userId, caseId, summary, used);
}
