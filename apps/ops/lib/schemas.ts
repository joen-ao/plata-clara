import { z } from 'zod';
import {
  CaseDecision,
  CaseStatus,
  Currency,
  DocKind,
  DocRequirement,
  HoldStatus,
  IncomeSourceStatus,
  IncomeType,
  Iso2,
  IsoDate,
  IsoDateTime,
  Money,
  MovementStatus,
  Periodicity,
  Purpose,
  Rail,
  Relationship,
  TrustedContactStatus,
  Uuid,
} from '@plata-clara/core';

/** Contratos de la consola (F3 §6). Los usan el servidor al responder y el navegador al leer. */
export const CaseFilter = z.enum(['open', 'escalated', 'closed']);
export const CaseParams = z.object({ id: Uuid });

export const CaseRow = z
  .object({
    id: Uuid,
    user_alias: z.string(),
    amount: Money,
    income_type: IncomeType,
    status: CaseStatus,
    decision: CaseDecision.nullable(),
    priority: z.number().int().min(1).max(3),
    elapsed_minutes: z.number().int().nonnegative(),
    discrepancy_count: z.number().int().nonnegative(),
  })
  .strict();
export const CaseListRes = z.object({ cases: z.array(CaseRow) }).strict();

/** Los valores comparados llegan como texto, número o dinero; se muestran, nunca se operan. */
/** La moneda del documento puede ser cualquiera: es justo lo que se está comparando. */
const DocMoney = z.object({ value: z.number(), currency: z.string().max(8) });
export const ComparedValue = z.union([z.string(), z.number(), DocMoney]).nullable();
export const Match = z.object({ field: z.string(), doc_value: ComparedValue, movement_value: ComparedValue });
export const Discrepancy = z.object({
  code: z.string(),
  doc_value: ComparedValue,
  movement_value: ComparedValue,
  user_acknowledged: z.boolean().default(false),
});

/** Sin recomendación ni puntaje: el esquema no los admite (F3 §7). */
export const AiCaseSummary = z
  .object({
    summary: z.string().max(800),
    checklist: z.array(z.object({ item: z.string().max(120), status: z.enum(['ok', 'check', 'missing']) }).strict()).max(10),
    noted_injection: z.boolean(),
  })
  .strict();

export const DocumentView = z
  .object({
    id: Uuid,
    kind: DocKind,
    mime: z.enum(['image/jpeg', 'image/png', 'application/pdf']),
    extraction_status: z.enum(['pending', 'done', 'failed']),
    extraction: z.record(z.string(), z.unknown()).nullable(),
    injection_suspected: z.boolean(),
    created_at: IsoDateTime,
  })
  .strict();
/** El archivo nunca viaja con la página: se firma al abrirlo y dura 60 s (F1 §8). */
export const DocumentUrlRes = z.object({ signed_url: z.url(), expires_in_s: z.literal(60) }).strict();

export const IncomeSourceView = z
  .object({
    id: Uuid,
    type: IncomeType,
    payer_name: z.string(),
    payer_country: Iso2.nullable(),
    relationship: Relationship.nullable(),
    purpose: Purpose.nullable(),
    amount_expected: z.number().nullable(),
    currency: Currency,
    periodicity: Periodicity,
    valid_from: IsoDate.nullable(),
    valid_to: IsoDate.nullable(),
    status: IncomeSourceStatus,
    declaration_transcript: z.string().nullable(),
    created_at: IsoDateTime,
  })
  .strict();

export const CaseEvent = z
  .object({
    id: z.number().int(),
    actor_type: z.enum(['user', 'ai', 'analyst', 'system', 'mcp']),
    event_type: z.string(),
    payload: z.record(z.string(), z.unknown()),
    model: z.string().nullable(),
    latency_ms: z.number().nullable(),
    input_tokens: z.number().nullable(),
    output_tokens: z.number().nullable(),
    cache_hit: z.boolean().nullable(),
    created_at: IsoDateTime,
  })
  .strict();

export const MovementView = z
  .object({
    id: Uuid,
    amount: Money,
    counterparty_name: z.string(),
    counterparty_country: Iso2.nullable(),
    rail: Rail,
    status: MovementStatus,
    occurred_at: IsoDateTime,
  })
  .strict();

export const CaseDetail = z
  .object({
    id: Uuid,
    status: CaseStatus,
    decision: CaseDecision.nullable(),
    decided_at: IsoDateTime.nullable(),
    priority: z.number().int().min(1).max(3),
    user_alias: z.string(),
    user_name: z.string(),
    income_type: IncomeType,
    hold_status: HoldStatus,
    eta_minutes: z.number().int(),
    elapsed_minutes: z.number().int().nonnegative(),
    required_docs: z.array(DocRequirement),
    missing_item: DocRequirement.nullable(),
    user_note: z.string().nullable(),
    created_at: IsoDateTime,
  })
  .strict();

export const CaseDetailRes = z
  .object({
    case: CaseDetail,
    movement: MovementView,
    income_source: IncomeSourceView.nullable(),
    documents: z.array(DocumentView),
    matches: z.array(Match),
    discrepancies: z.array(Discrepancy),
    ai_summary: AiCaseSummary.nullable(),
    ai_summary_state: z.enum(['ready', 'pending', 'unavailable']),
    doc_options: z.array(DocRequirement),
    events: z.array(CaseEvent),
  })
  .strict();

export const OpenCaseRes = z.object({ opened: z.boolean() }).strict();

export const ApprovalCodeReq = z.object({ action: CaseDecision }).strict();
export const ApprovalCodeRes = z
  .object({
    issued: z.literal(true),
    delivery: z.literal('analyst_device_mock'),
    expires_in_s: z.literal(120),
    /** Solo con DEMO_MODE=seed: lo pinta el panel "Dispositivo del analista (simulado)". */
    demo_code: z.string().regex(/^\d{6}$/).optional(),
  })
  .strict();

export const DecisionReq = z
  .object({
    decision: CaseDecision,
    approval_code: z.string().regex(/^\d{6}$/),
    requested_doc: DocRequirement.optional(),
  })
  .strict()
  .refine((r) => (r.decision === 'more_info') === (r.requested_doc !== undefined), {
    error: 'requested_doc es obligatorio solo en more_info',
  });
export const DecisionRes = z.object({ case_status: CaseStatus, hold_status: HoldStatus }).strict();

export const ExpedienteFilter = z.enum(['pending_review', 'accepted', 'needs_info']);
export const ExpedienteRow = z
  .object({
    source: IncomeSourceView,
    user_alias: z.string(),
    document: DocumentView.nullable(),
    contacts: z.array(z.object({ name: z.string(), country: Iso2.nullable(), status: TrustedContactStatus }).strict()),
  })
  .strict();
export const ExpedienteListRes = z.object({ expedientes: z.array(ExpedienteRow) }).strict();
export const ExpedienteReviewReq = z.object({ income_source_id: Uuid, decision: z.enum(['accepted', 'needs_info']) }).strict();
export const ExpedienteReviewRes = z.object({ status: IncomeSourceStatus }).strict();

/** Contactos que no se revisan junto con una fuente: sueltos o agregados a una ya aceptada. */
export const ContactRow = z
  .object({
    id: Uuid,
    name: z.string(),
    country: Iso2.nullable(),
    origin: z.enum(['file', 'unexpected_payer']),
    user_alias: z.string(),
    source_payer: z.string().nullable(),
    created_at: IsoDateTime,
  })
  .strict();
export const ContactListRes = z.object({ contacts: z.array(ContactRow) }).strict();
export const ContactReviewReq = z.object({ trusted_contact_id: Uuid, decision: z.literal('active') }).strict();
export const ContactReviewRes = z.object({ status: TrustedContactStatus }).strict();

export const RosQuery = z.object({ case_id: Uuid });
export const RosReq = z.object({ case_id: Uuid, filed: z.boolean() }).strict();
export const RosStateRes = z.object({ filed: z.boolean() }).strict();
export const RosRes = z.object({ ok: z.literal(true) }).strict();

/** F7 §6.3. */
export const DemoEventReq = z.discriminatedUnion('type', [
  z.object({ type: z.literal('incoming_payment'), scenario: z.enum(['carla_unexpected', 'brightline_monthly', 'brother_rent']) }).strict(),
  z.object({ type: z.literal('hold'), scenario: z.literal('brightline_nov') }).strict(),
  z
    .object({
      type: z.literal('fake_sms'),
      scenario: z.enum(['llave_bloqueada', 'acepta_transferencia', 'whatsapp_soporte', 'codigo_robado']),
    })
    .strict(),
  z.object({ type: z.literal('reset') }).strict(),
]);
export const DemoEventRes = z.object({ ok: z.literal(true), event_id: Uuid }).strict();
export const DemoStatusRes = z
  .object({
    ai_calls: z.number().int(),
    cache_hits: z.number().int(),
    cache_misses: z.number().int(),
    adapter: z.enum(['mock', 'live']),
  })
  .strict();

export const ApiErrorBody = z.object({ error: z.string() });

export type CaseFilter = z.infer<typeof CaseFilter>;
export type CaseRow = z.infer<typeof CaseRow>;
export type CaseDetailRes = z.infer<typeof CaseDetailRes>;
export type ContactRow = z.infer<typeof ContactRow>;
export type CaseEvent = z.infer<typeof CaseEvent>;
export type ComparedValue = z.infer<typeof ComparedValue>;
export type DocumentView = z.infer<typeof DocumentView>;
export type ExpedienteFilter = z.infer<typeof ExpedienteFilter>;
export type ExpedienteRow = z.infer<typeof ExpedienteRow>;
export type IncomeSourceView = z.infer<typeof IncomeSourceView>;
export type DemoStatusRes = z.infer<typeof DemoStatusRes>;
