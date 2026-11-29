import { z } from 'zod';
import { Iso2, IsoDate, PeriodMonth } from './common';
import { DocKind, Periodicity, Purpose, Relationship } from './enums';

/** Salida de la IA al leer un documento. Sin campos de decisión ni de riesgo. */
export const IncomeExtraction = z
  .object({
    doc_kind: DocKind,
    payer_name: z.string().max(120).nullable(),
    payer_country: Iso2.nullable(),
    beneficiary_name: z.string().max(120).nullable(),
    amount: z.number().nonnegative().nullable(),
    currency: z.string().length(3).nullable(),
    periodicity: Periodicity.nullable(),
    issue_date: IsoDate.nullable(),
    valid_from: IsoDate.nullable(),
    valid_to: IsoDate.nullable(),
    period_label: PeriodMonth.nullable(),
    field_confidence: z.record(z.string(), z.enum(['high', 'low'])),
    injection_suspected: z.boolean(),
  })
  .strict();

export const FamilyDeclaration = z
  .object({
    sender_name: z.string().max(80).nullable(),
    relationship: Relationship.nullable(),
    sender_country: Iso2.nullable(),
    purpose: Purpose.nullable(),
    amount: z.number().positive().nullable(),
    currency: z.string().length(3).nullable(),
    periodicity: Periodicity.nullable(),
    off_topic: z.boolean(),
  })
  .strict();

export type IncomeExtraction = z.infer<typeof IncomeExtraction>;
export type FamilyDeclaration = z.infer<typeof FamilyDeclaration>;
