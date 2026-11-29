import 'server-only';
import { z } from 'zod';
import { CaseDecision, CaseStatus, DocRequirement, HoldStatus, IncomeType, MovementStatus, Rail } from '@plata-clara/core';
import { canEscalate } from '../case-rules';
import { docOptionsFor } from '../doc-options';
import { AiCaseSummary, CaseEvent, Discrepancy, Match, type CaseDetailRes, type CaseFilter, type CaseRow } from '../schemas';
import { HttpError } from './http';
import type { Supabase } from './supabase';
import { DOC_COLUMNS, DocRow, rows, SOURCE_COLUMNS, SourceRow, toDocumentView, toSourceView } from './views';

const Movement = z.object({
  id: z.string(),
  amount: z.number(),
  currency: z.enum(['USD', 'COP']),
  counterparty_name: z.string(),
  counterparty_country: z.string().nullable(),
  rail: Rail,
  status: MovementStatus,
  income_source_id: z.string().nullable(),
  occurred_at: z.string(),
});
const Hold = z.object({
  id: z.string(),
  income_type: IncomeType,
  status: HoldStatus,
  eta_minutes: z.number().int(),
  required_docs: z.array(DocRequirement),
  missing_item: DocRequirement.nullable(),
  created_at: z.string(),
  released_at: z.string().nullable(),
  rejected_at: z.string().nullable(),
  movements: Movement,
});
const Case = z.object({
  id: z.string(),
  user_id: z.string(),
  status: CaseStatus,
  decision: CaseDecision.nullable(),
  decided_at: z.string().nullable(),
  priority: z.number().int(),
  ai_summary: z.unknown(),
  matches: z.unknown(),
  discrepancies: z.unknown(),
  user_note: z.string().nullable(),
  declaration_ref: z.string().nullable(),
  created_at: z.string(),
  users: z.object({ display_name: z.string(), demo_alias: z.string() }),
  holds: Hold,
});

const COLUMNS = `id, user_id, status, decision, decided_at, priority, ai_summary, matches, discrepancies, user_note, declaration_ref, created_at,
  users!cases_user_id_fkey(display_name, demo_alias),
  holds!cases_hold_id_fkey(id, income_type, status, eta_minutes, required_docs, missing_item, created_at, released_at, rejected_at,
    movements!holds_movement_id_fkey(id, amount, currency, counterparty_name, counterparty_country, rail, status, income_source_id, occurred_at))`;

const STATUSES: Record<CaseFilter, CaseStatus[]> = { open: ['open', 'waiting_user'], escalated: ['escalated'], closed: ['closed'] };

export const elapsedMinutes = (from: string, to: string | null, now = Date.now()) =>
  Math.max(0, Math.floor(((to ? Date.parse(to) : now) - Date.parse(from)) / 60_000));

/** Regla fija de F3 §5: solo antigüedad contra el estimado. Ningún dato de riesgo entra aquí. */
export const effectivePriority = (base: number, elapsed: number, eta: number, status: CaseStatus) =>
  status !== 'closed' && elapsed > eta ? 1 : base;

/** Una discrepancia con formato raro se muestra igual: ocultarla sería peor. */
export function readDiscrepancies(raw: unknown) {
  return (Array.isArray(raw) ? raw : []).map((d: unknown) => {
    const r = Discrepancy.safeParse(d);
    return r.success ? r.data : { code: 'UNKNOWN', doc_value: JSON.stringify(d).slice(0, 120), movement_value: null, user_acknowledged: false };
  });
}
const readMatches = (raw: unknown) =>
  (Array.isArray(raw) ? raw : []).flatMap((m: unknown) => {
    const r = Match.safeParse(m);
    return r.success ? [r.data] : [];
  });

function base(c: z.infer<typeof Case>) {
  const h = c.holds;
  const elapsed = elapsedMinutes(h.created_at, h.released_at ?? h.rejected_at);
  return { elapsed, priority: effectivePriority(c.priority, elapsed, h.eta_minutes, c.status) };
}

export async function listCases(db: Supabase, filter: CaseFilter): Promise<CaseRow[]> {
  const list = rows(Case, await db.from('cases').select(COLUMNS).in('status', STATUSES[filter]).limit(200));
  return list
    .map((c) => ({ c, ...base(c) }))
    .sort((a, b) => a.priority - b.priority || Date.parse(a.c.holds.created_at) - Date.parse(b.c.holds.created_at) || a.c.id.localeCompare(b.c.id))
    .map(({ c, elapsed, priority }) => ({
      id: c.id,
      user_alias: c.users.demo_alias,
      amount: { value: c.holds.movements.amount, currency: c.holds.movements.currency },
      income_type: c.holds.income_type,
      status: c.status,
      decision: c.decision,
      priority,
      elapsed_minutes: elapsed,
      discrepancy_count: readDiscrepancies(c.discrepancies).length,
    }));
}

async function loadCase(db: Supabase, id: string) {
  const [c] = rows(Case, await db.from('cases').select(COLUMNS).eq('id', id).limit(1));
  if (!c) throw new HttpError(404, 'NOT_FOUND');
  return c;
}

const optionsOf = (c: z.infer<typeof Case>) =>
  docOptionsFor({
    income_type: c.holds.income_type,
    required_docs: c.holds.required_docs,
    payer_name: c.holds.movements.counterparty_name,
    occurred_at: c.holds.movements.occurred_at,
  });

/** Todo lo que una decisión necesita, también para el aviso: después de decidir no se vuelve a leer la base. */
export async function decisionFacts(db: Supabase, id: string) {
  const c = await loadCase(db, id);
  const { id: holdId, status: holdStatus, created_at: holdCreatedAt } = c.holds;
  return { status: c.status, userId: c.user_id, holdId, holdStatus, holdCreatedAt, doc_options: optionsOf(c) };
}

/**
 * La base lo vuelve a comprobar. Escalar fuera de `in_review` dejaría a la usuaria en un estado del
 * que su gemela sí sale.
 */
export function assertDecidable(f: { status: CaseStatus; holdStatus: HoldStatus }, decision: CaseDecision): void {
  if (f.status === 'closed' || (decision === 'escalated' && !canEscalate(f.status, f.holdStatus))) throw new HttpError(409, 'INVALID_STATE');
}

/** Estado del caso que resulta de cada decisión (lo fija la base). */
export const STATUS_AFTER = { approved: 'closed', rejected: 'closed', more_info: 'waiting_user', escalated: 'escalated' } as const satisfies Record<CaseDecision, CaseStatus>;

const SUMMARY_GRACE_MS = 60_000;

export async function getCaseDetail(db: Supabase, id: string): Promise<CaseDetailRes> {
  const c = await loadCase(db, id);
  const h = c.holds;
  const m = h.movements;
  const sourceId = c.declaration_ref ?? m.income_source_id;
  const [sources, linked, events] = await Promise.all([
    sourceId ? db.from('income_sources').select(SOURCE_COLUMNS).eq('id', sourceId).eq('user_id', c.user_id).limit(1) : { data: [], error: null },
    db.from('documents').select(DOC_COLUMNS).eq('user_id', c.user_id).order('created_at', { ascending: false }).limit(50),
    db
      .from('case_events')
      .select('id, actor_type, event_type, payload, model, latency_ms, input_tokens, output_tokens, cache_hit, created_at')
      .eq('case_id', id)
      .order('id')
      .limit(200),
  ]);
  const [source] = rows(SourceRow, sources);
  const docs = rows(DocRow, linked).filter(
    (d) => d.linked_hold_id === h.id || (source && (d.linked_income_source_id === source.id || d.id === source.source_document_id)),
  );
  const eventList = rows(CaseEvent, events);
  const summary = AiCaseSummary.safeParse(c.ai_summary);
  const summaryTried = eventList.some((e) => e.event_type === 'ai_summary');
  const { elapsed, priority } = base(c);
  return {
    case: {
      id: c.id,
      status: c.status,
      decision: c.decision,
      decided_at: c.decided_at,
      priority,
      user_alias: c.users.demo_alias,
      user_name: c.users.display_name,
      income_type: h.income_type,
      hold_status: h.status,
      eta_minutes: h.eta_minutes,
      elapsed_minutes: elapsed,
      required_docs: h.required_docs,
      missing_item: h.missing_item,
      user_note: c.user_note,
      created_at: c.created_at,
    },
    movement: {
      id: m.id,
      amount: { value: m.amount, currency: m.currency },
      counterparty_name: m.counterparty_name,
      counterparty_country: m.counterparty_country,
      rail: m.rail,
      status: m.status,
      occurred_at: m.occurred_at,
    },
    income_source: source ? toSourceView(source) : null,
    documents: docs.map(toDocumentView),
    matches: readMatches(c.matches),
    discrepancies: readDiscrepancies(c.discrepancies).sort((a, b) => Number(b.user_acknowledged) - Number(a.user_acknowledged)),
    ai_summary: summary.success ? summary.data : null,
    ai_summary_state: summary.success
      ? 'ready'
      : c.ai_summary === null && !summaryTried && Date.now() - Date.parse(c.created_at) < SUMMARY_GRACE_MS
        ? 'pending'
        : 'unavailable',
    doc_options: optionsOf(c),
    events: eventList,
  };
}

/** Gemelo del guion (panel de demo). */
export async function findTwinCase(db: Supabase): Promise<{ id: string; alias: string } | null> {
  const [t] = rows(
    z.object({ id: z.string(), users: z.object({ demo_alias: z.string() }) }),
    await db.from('cases').select('id, users!cases_user_id_fkey!inner(demo_alias)').eq('users.demo_alias', 'yorgelis-gemela').limit(1),
  );
  return t ? { id: t.id, alias: t.users.demo_alias } : null;
}
