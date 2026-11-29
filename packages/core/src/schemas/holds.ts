import { z } from 'zod';
import { IsoDateTime, Money, PeriodMonth, Uuid } from './common';
import { HoldStatus, PublicStep } from './enums';

const payerName = z.string().min(1).max(80);

/** Documentos fijos por tipo de ingreso, nunca por riesgo. */
export const DocRequirement = z.discriminatedUnion('doc_id', [
  z.object({
    doc_id: z.literal('DOC_INVOICE_PERIOD'),
    fields: z.object({ period: PeriodMonth, payer_name: payerName }).strict(),
  }).strict(),
  z.object({
    doc_id: z.literal('DOC_CONTRACT'),
    fields: z.object({ payer_name: payerName }).strict(),
  }).strict(),
  z.object({
    doc_id: z.literal('DOC_PAYSLIP_PERIOD'),
    fields: z.object({ period: PeriodMonth }).strict(),
  }).strict(),
  z.object({
    doc_id: z.literal('DOC_FAMILY_DECLARATION'),
    fields: z.object({}).strict(),
  }).strict(),
  z.object({ doc_id: z.literal('DOC_SALE_PROOF'), fields: z.object({}).strict() }).strict(),
]);

/** Única forma en que una retención llega a la usuaria. Un campo extra la invalida. */
export const HoldPublicView = z
  .object({
    id: Uuid,
    movement_id: Uuid,
    amount: Money,
    public_category: z.literal('HOLD_CAT_SOURCE_OF_FUNDS'),
    required_docs: z.array(DocRequirement),
    status: HoldStatus,
    missing_item: DocRequirement.nullable(),
    eta_minutes: z.number().int().positive(),
    created_at: IsoDateTime,
    released_at: IsoDateTime.nullable(),
  })
  .strict();

export const PublicTimelineStep = z.object({ step: PublicStep, at: IsoDateTime }).strict();

export type DocRequirement = z.infer<typeof DocRequirement>;
export type HoldPublicView = z.infer<typeof HoldPublicView>;
export type PublicTimelineStep = z.infer<typeof PublicTimelineStep>;
