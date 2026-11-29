import { AccountCurrency, mobile, type Periodicity, type Purpose, type Relationship } from '@plata-clara/core';
import type { z } from 'zod';
import { amountText, parseAmount } from './amount';
import type { IncomeDraft } from './drafts';

export interface IncomeForm {
  payer_name: string;
  payer_country: string | null;
  relationship: z.infer<typeof Relationship> | null;
  purpose: z.infer<typeof Purpose> | null;
  amount: string;
  currency: z.infer<typeof AccountCurrency>;
  periodicity: z.infer<typeof Periodicity> | null;
  valid_from: string;
  valid_to: string;
}
export type FormField = keyof IncomeForm;

const knownCurrency = (d: IncomeDraft): IncomeForm['currency'] => AccountCurrency.safeParse(d.known?.amount_expected?.currency).data ?? 'USD';

export const initialForm = (d: IncomeDraft): IncomeForm => ({
  payer_name: d.extraction?.payer_name ?? d.declaration?.sender_name ?? d.known?.payer_name ?? '',
  payer_country: d.extraction?.payer_country ?? d.declaration?.sender_country ?? d.known?.payer_country ?? null,
  relationship: d.declaration?.relationship ?? null,
  purpose: d.declaration?.purpose ?? null,
  amount: amountText(d.extraction?.amount ?? d.declaration?.amount ?? d.known?.amount_expected?.value ?? null),
  currency: d.extraction?.currency ?? d.declaration?.currency ?? knownCurrency(d),
  periodicity: d.extraction?.periodicity ?? d.declaration?.periodicity ?? d.known?.periodicity ?? null,
  // Una venta solo tiene fecha; los demás, vigencia.
  valid_from: (d.type === 'sale' ? d.extraction?.issue_date : d.extraction?.valid_from) ?? '',
  valid_to: d.type === 'sale' ? '' : (d.extraction?.valid_to ?? ''),
});

export const fieldsFor = (type: IncomeDraft['type']): readonly FormField[] => {
  switch (type) {
    case 'family':
      return ['payer_name', 'relationship', 'payer_country', 'purpose', 'amount', 'currency', 'periodicity'];
    case 'sale':
      return ['payer_name', 'payer_country', 'amount', 'currency', 'valid_from', 'periodicity'];
    case 'client':
    case 'salary':
      return ['payer_name', 'payer_country', 'amount', 'currency', 'periodicity', 'valid_from', 'valid_to'];
  }
};

const EXTRACTED: Partial<Record<z.infer<typeof mobile.ExtractionField>, FormField>> = {
  payer_name: 'payer_name', payer_country: 'payer_country', amount: 'amount', currency: 'currency', periodicity: 'periodicity', valid_from: 'valid_from', valid_to: 'valid_to',
};
const isEmpty = (form: IncomeForm, field: FormField) => form[field] === null || form[field] === '';

/** Campos que la lectura dejó por completar, más los que siguen vacíos. La app nunca los inventa. */
export const toComplete = (d: IncomeDraft, form: IncomeForm): Set<FormField> => {
  const visible = fieldsFor(d.type);
  const out = new Set<FormField>();
  for (const f of d.extraction?.incomplete ?? []) {
    const field = f === 'issue_date' ? (d.type === 'sale' ? 'valid_from' : undefined) : EXTRACTED[f];
    if (field !== undefined && visible.includes(field)) out.add(field);
  }
  // Al corregir, la API no devuelve la vigencia: se vuelve a pedir para no perderla.
  const dates = d.replacesId === undefined ? ['valid_from', 'valid_to'] : [];
  for (const f of visible) if (isEmpty(form, f) && !dates.includes(f)) out.add(f);
  return out;
};

const REQ_FIELD: Record<string, FormField> = { amount_expected: 'amount' };
type Req = z.output<typeof mobile.IncomeSourceReq>;

/** Arma la petición y deja que el contrato valide; devuelve los campos por revisar. */
export const buildIncomeRequest = (d: IncomeDraft, form: IncomeForm): { ok: true; body: Req } | { ok: false; fields: Set<FormField> } => {
  const amount = form.amount.trim() === '' ? undefined : (parseAmount(form.amount) ?? Number.NaN);
  const family = d.type === 'family';
  // Corregir reemplaza lo declarado: sin estos dos se borraría lo que ya había contado.
  if (family && d.replacesId !== undefined) {
    const lost = (['relationship', 'purpose'] as const).filter((f) => form[f] === null);
    if (lost.length > 0) return { ok: false, fields: new Set<FormField>(lost) };
  }
  const parsed = mobile.IncomeSourceReq.safeParse({
    type: d.type,
    payer_name: form.payer_name,
    payer_country: form.payer_country ?? undefined,
    periodicity: form.periodicity ?? undefined,
    currency: form.currency,
    ...(amount === undefined ? {} : { amount_expected: amount }),
    ...(family && form.relationship !== null ? { relationship: form.relationship } : {}),
    ...(family && form.purpose !== null ? { purpose: form.purpose } : {}),
    ...(form.valid_from.trim() === '' ? {} : { valid_from: form.valid_from.trim() }),
    ...(form.valid_to.trim() === '' ? {} : { valid_to: form.valid_to.trim() }),
    ...(d.documentId === undefined ? {} : { source_document_id: d.documentId }),
    ...(d.replacesId === undefined ? {} : { replaces_id: d.replacesId }),
    ...(d.transcript === undefined ? {} : { transcript: d.transcript }),
  });
  if (parsed.success) {
    const { valid_from: from, valid_to: to } = parsed.data;
    if (from !== undefined && to !== undefined && from > to) return { ok: false, fields: new Set<FormField>(['valid_to']) };
    return { ok: true, body: parsed.data };
  }
  return { ok: false, fields: new Set(parsed.error.issues.map((i) => REQ_FIELD[String(i.path[0])] ?? (String(i.path[0]) as FormField))) };
};
