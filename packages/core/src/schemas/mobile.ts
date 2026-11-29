import { z } from 'zod';
import { CatalogIdSchema, RenderedMessage } from '../catalog';
import { userData, userFacingResponse } from '../guard';
import { AccountCurrency, Iso2, IsoDate, IsoDateTime, Money, PeriodMonth, Uuid } from './common';
import { DocKind, IncomeSourceStatus, IncomeType, MovementStatus, Periodicity, Purpose, Relationship, TrustedContactStatus } from './enums';
import { HoldPublicView, PublicTimelineStep } from './holds';

/** Contrato de la API de la app. Toda respuesta pasa por el guard: IDs del catálogo o datos de la usuaria. */
const Sha256 = z.string().regex(/^[0-9a-f]{64}$/);
const HttpsOrLocalUrl = z.string().regex(/^https?:\/\/[^\s<>"]+$/);
const ErrorMessage = z.enum(['MSG_GENERIC_ERROR', 'MSG_GUARD_DEFLECT', 'MSG_INSUFFICIENT_FUNDS', 'MSG_QUOTE_EXPIRED', 'MSG_OFFLINE']);
export const MobileError = userFacingResponse({ error: ErrorMessage });

// --- F1 ---------------------------------------------------------------------
export const ExtractionField = z.enum(['payer_name', 'payer_country', 'beneficiary_name', 'amount', 'currency', 'periodicity', 'issue_date', 'valid_from', 'valid_to', 'period_label']);
export const ExtractionPublic = userFacingResponse({
  doc_kind: DocKind,
  payer_name: userData(120).nullable(),
  payer_country: Iso2.nullable(),
  amount: z.number().nullable(),
  currency: AccountCurrency.nullable(),
  periodicity: Periodicity.nullable(),
  issue_date: IsoDate.nullable(),
  valid_from: IsoDate.nullable(),
  valid_to: IsoDate.nullable(),
  period_label: PeriodMonth.nullable(),
  /** Campos que la persona debe completar o revisar ella misma. */
  incomplete: z.array(ExtractionField),
});
export const UploadUrlReq = z.object({ mime: z.enum(['image/jpeg', 'image/png', 'application/pdf']), sha256: Sha256, kind: DocKind }).strict();
export const UploadUrlRes = userFacingResponse({ document_id: Uuid, signed_url: HttpsOrLocalUrl.nullable(), already_exists: z.boolean() });
export const ExtractRes = userFacingResponse({
  status: z.enum(['done', 'failed']),
  extraction: ExtractionPublic.nullable(),
  message_id: z.enum(['MSG_FILE_REVIEW', 'MSG_FILE_UNREADABLE']),
});
export const DeclareReq = z.object({ transcript: z.string().min(5).max(1000), input_mode: z.enum(['voice', 'text']) }).strict();
export const DeclareRes = userFacingResponse({
  declaration: userFacingResponse({
    sender_name: userData(80).nullable(),
    relationship: Relationship.nullable(),
    sender_country: Iso2.nullable(),
    purpose: Purpose.nullable(),
    amount: z.number().nullable(),
    currency: AccountCurrency.nullable(),
    periodicity: Periodicity.nullable(),
  }),
  message_id: z.enum(['MSG_GUARD_DEFLECT']).optional(),
});
export const IncomeSourceReq = z
  .object({
    type: IncomeType,
    payer_name: z.string().trim().min(2).max(80),
    payer_country: Iso2,
    relationship: Relationship.optional(),
    purpose: Purpose.optional(),
    amount_expected: z.number().positive().max(500_000_000).optional(),
    currency: AccountCurrency.default('USD'),
    periodicity: Periodicity,
    valid_from: IsoDate.optional(),
    valid_to: IsoDate.optional(),
    source_document_id: Uuid.optional(),
    transcript: z.string().max(1000).optional(),
    /** Corrige una fuente propia en `needs_info`; vuelve a revisión humana. */
    replaces_id: Uuid.optional(),
  })
  .strip()
  // Tope de formulario para evitar errores de digitación, por moneda.
  .refine((r) => r.currency === 'COP' || (r.amount_expected ?? 0) <= 100_000, { path: ['amount_expected'], error: 'Monto fuera de rango' }); // F1 §8: un `status` en el cuerpo se ignora, nunca se guarda.
export const IncomeSourceRes = userFacingResponse({ income_source_id: Uuid, trusted_contact_id: Uuid, message: RenderedMessage });
export const IncomeSourcePublic = userFacingResponse({
  id: Uuid,
  type: IncomeType,
  payer_name: userData(80),
  payer_country: Iso2.nullable(),
  amount_expected: Money.nullable(),
  periodicity: Periodicity,
  status: IncomeSourceStatus,
});
export const TrustedContactPublic = userFacingResponse({ id: Uuid, name: userData(80), country: Iso2.nullable(), status: TrustedContactStatus });
export const IncomeSourcesRes = userFacingResponse({ sources: z.array(IncomeSourcePublic), contacts: z.array(TrustedContactPublic) });
export const FromMovementReq = z.object({ movement_id: Uuid, income_source_id: Uuid.nullable(), known: z.boolean() }).strict();
export const FromMovementRes = userFacingResponse({ message: RenderedMessage, trusted_contact_id: Uuid.optional() });
export const MovementPublic = userFacingResponse({
  id: Uuid,
  direction: z.enum(['in', 'out']),
  amount: Money,
  counterparty_name: userData(120),
  status: MovementStatus,
  occurred_at: IsoDateTime,
  /** true si ya está en sus contactos. Sale del expediente, no de señales de riesgo. */
  payer_known: z.boolean(),
});
export const MovementsRes = userFacingResponse({ movements: z.array(MovementPublic) });

// --- F2 ---------------------------------------------------------------------
export const HoldsRes = userFacingResponse({ holds: z.array(HoldPublicView) });
export const HoldDetailRes = HoldPublicView.extend({ timeline: z.array(PublicTimelineStep) }).strict();
export const HoldDocumentReq = z.object({ document_id: Uuid }).strict();
export const HoldDocumentRes = userFacingResponse({ result: z.enum(['ok', 'mismatch', 'unreadable']), messages: z.array(RenderedMessage) });
export const HoldSubmitReq = z
  .object({
    document_ids: z.array(Uuid).max(5),
    /** Declaración ya registrada en su expediente: basta para una retención familiar. */
    declaration_ref: Uuid.optional(),
    user_note: z.string().max(280).optional(),
    acknowledged_mismatch: z.boolean().default(false),
  })
  .strict()
  .refine((r) => r.document_ids.length > 0 || r.declaration_ref !== undefined, { error: 'Falta documento o declaración' });
export const HoldSubmitRes = userFacingResponse({ status: z.literal('submitted'), message_id: z.literal('MSG_CASE_SENT') });

// --- F4 ---------------------------------------------------------------------
export const NoticeCode = z.string().regex(/^[A-Z]{3,8}-\d{2}$/);
export const RelatedEntity = userFacingResponse({ type: z.enum(['hold', 'movement', 'transfer']), id: Uuid });
export const NoticePublic = userFacingResponse({ id: Uuid, message: RenderedMessage, code: NoticeCode, sent_at: IsoDateTime, read: z.boolean(), related_entity: RelatedEntity.nullable() });
export const NoticesRes = userFacingResponse({ notices: z.array(NoticePublic) });
export const VerifyReq = z.object({ text: z.string().min(3).max(2000), input_mode: z.enum(['paste', 'voice']) }).strict();
export const VerifyRes = userFacingResponse({
  verdict: z.enum(['genuine', 'not_belo', 'modified']),
  message: RenderedMessage,
  /** Presente si el texto hace una pregunta fuera de tema. */
  deflect_id: z.literal('MSG_GUARD_DEFLECT').optional(),
  notification_id: Uuid.optional(),
  explain_token: Uuid.optional(),
});
export const FlagId = z.enum(['FLAG_LINK', 'FLAG_URGENCY', 'FLAG_ASKS_CODE', 'FLAG_ACCEPT_TRANSFER', 'FLAG_THREAT_BLOCK', 'FLAG_WHATSAPP', 'FLAG_OFF_CHANNEL_CONTACT']);
export const TipId = z.enum(['TIP_OPEN_APP', 'TIP_NO_CODES', 'TIP_NO_LINKS']);
const Span = userFacingResponse({ start: z.number().int().nonnegative(), end: z.number().int().positive() });
export const ExplainReq = z.object({ explain_token: Uuid }).strict();
export const ExplainRes = userFacingResponse({
  flags: z.array(userFacingResponse({ flag_id: FlagId, spans: z.array(Span).max(3) })).max(7),
  tips: z.array(TipId).max(3),
  fallback: z.boolean(),
});

// --- F5 y F8 ------------------------------------------------------------------
export const SaveSuggestion = userFacingResponse({ id: Uuid, percent: z.literal(10), amount: Money });
export const MoneySummaryRes = userFacingResponse({
  balances: z.array(userFacingResponse({ currency: AccountCurrency, available: Money, held: Money })),
  savings: userFacingResponse({ balance: Money }),
  pending_suggestion: SaveSuggestion.nullable(),
});
export const SavingsConfirmReq = z.object({ suggestion_id: Uuid, accept: z.boolean(), user_confirmed: z.literal(true) }).strict();
export const SavingsConfirmRes = userFacingResponse({ message: RenderedMessage.optional(), savings_balance: Money });
export const RemittancePreviewReq = z.object({ amount_usd: z.number().positive().max(1000), beneficiary_id: z.literal('seed-mama') }).strict();
export const RemittancePreviewRes = userFacingResponse({
  preview_id: Uuid,
  quote: RenderedMessage,
  trm: RenderedMessage.nullable(),
  expires_at: IsoDateTime,
  simulated: z.literal(true),
});
export const RemittanceConfirmReq = z.object({ preview_id: Uuid, user_confirmed: z.literal(true), device_auth: z.enum(['biometric', 'pin', 'tap_twice']) }).strict();
export const RemittanceConfirmRes = userFacingResponse({ transfer_id: Uuid, status: z.literal('completed'), message: RenderedMessage });
export const HistoryRes = userFacingResponse({
  consecutive_months: z.number().int().nonnegative(),
  months: z.array(userFacingResponse({ month: PeriodMonth, total: Money, lines: z.array(userFacingResponse({ type: IncomeType, relationship: Relationship.nullable(), amount: Money })) })),
});

// --- Demo (F7) ----------------------------------------------------------------
export const DemoEventReq = z.discriminatedUnion('type', [
  z.object({ type: z.literal('incoming_payment'), scenario: z.enum(['carla_unexpected', 'brightline_monthly', 'brother_rent']) }).strict(),
  z.object({ type: z.literal('hold'), scenario: z.literal('brightline_nov') }).strict(),
  z.object({ type: z.literal('fake_sms'), scenario: z.enum(['llave_bloqueada', 'acepta_transferencia', 'whatsapp_soporte', 'codigo_robado']) }).strict(),
  z.object({ type: z.literal('reset') }).strict(),
]);
export const DemoStatusRes = z.object({ ai_calls: z.number().int(), cache_hits: z.number().int(), cache_misses: z.number().int(), adapter: z.literal('mock') }).strict();
export const DemoEventRes = z.object({ ok: z.literal(true), event_id: Uuid }).strict();

/** Respuestas que llegan a la app: las recorre el guard y el test de indistinguibilidad. */
export const MOBILE_RESPONSES = {
  MobileError, UploadUrlRes, ExtractRes, DeclareRes, IncomeSourceRes, IncomeSourcesRes, FromMovementRes, MovementsRes,
  HoldsRes, HoldDetailRes, HoldDocumentRes, HoldSubmitRes, NoticesRes, VerifyRes, ExplainRes, MoneySummaryRes,
  SavingsConfirmRes, RemittancePreviewRes, RemittanceConfirmRes, HistoryRes,
} as const;
export type MobileRes<K extends keyof typeof MOBILE_RESPONSES> = z.infer<(typeof MOBILE_RESPONSES)[K]>;
export type MessageId = z.infer<typeof CatalogIdSchema>;
