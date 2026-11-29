import { requiredDocsFor, type DocRequirement, type IncomeType } from '@plata-clara/core';

interface HoldFacts {
  income_type: IncomeType;
  required_docs: readonly DocRequirement[];
  payer_name: string;
  occurred_at: string;
}

const key = (d: DocRequirement) => JSON.stringify([d.doc_id, Object.entries(d.fields).sort(([a], [b]) => a.localeCompare(b))]);
export const isAllowedDoc = (doc: DocRequirement, options: readonly DocRequirement[]) => options.some((o) => key(o) === key(doc));

/**
 * Lista FIJA por tipo de ingreso de lo que el analista puede pedir (H3.4): lo que ya pedía la
 * retención más el contrato cuando hay uno. Depende solo del pago, nunca del riesgo.
 */
export function docOptionsFor(h: HoldFacts): DocRequirement[] {
  const base = h.required_docs.length > 0 ? [...h.required_docs] : requiredDocsFor(h.income_type, h);
  if (h.income_type === 'client' || h.income_type === 'salary') {
    const contract: DocRequirement = { doc_id: 'DOC_CONTRACT', fields: { payer_name: h.payer_name.trim().slice(0, 80) } };
    if (!isAllowedDoc(contract, base)) base.push(contract);
  }
  return base;
}
