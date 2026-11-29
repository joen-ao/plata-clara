import { coherenceReport, matchPayer, type CoherenceMovement, type CoherenceReport, type IncomeExtraction } from '@plata-clara/core';
import type { CaseInput } from '@plata-clara/ai';

/**
 * Lo que entra al agente del caso. Este archivo es la frontera de la regla 4: solo conoce el movimiento, el
 * expediente y los documentos de la usuaria. No consulta la base y no recibe señales internas.
 */
export interface CaseDoc {
  id: string;
  kind: CaseInput['documents'][number]['kind'];
  extraction: IncomeExtraction | null;
}
export interface CaseMovement extends CoherenceMovement {
  id: string;
  currency: 'USD' | 'COP';
  counterparty_country: string | null;
  rail: CaseInput['movement']['rail'];
}
export interface CaseSource {
  id: string;
  type: 'client' | 'family' | 'sale' | 'salary';
  payer_name: string;
  payer_country: string | null;
  amount_expected: number | null;
  currency: 'USD' | 'COP';
  periodicity: NonNullable<CaseInput['income_source']>['periodicity'];
}

export interface DocCheck {
  doc: CaseDoc;
  result: CoherenceReport['result'];
  messages: CoherenceReport['messages'];
  matches: CaseInput['matches'];
  discrepancies: Omit<CaseInput['discrepancies'][number], 'user_acknowledged'>[];
}

/** Documento contra pago, en código. `null` de extracción = ilegible. */
export function checkDocument(doc: CaseDoc, movement: CoherenceMovement, contacts: readonly { readonly name: string }[]): DocCheck {
  const e = doc.extraction;
  if (!e) return { doc, result: 'unreadable', messages: [{ message_id: 'MSG_DOC_UNREADABLE', fields: {} }], matches: [], discrepancies: [] };
  const report = coherenceReport(e, movement, contacts);
  const differs = new Set(report.discrepancies.map((d) => d.code));
  const matches: CaseInput['matches'] = [];
  if (e.amount !== null && !report.unreadable.includes('amount') && !differs.has('AMOUNT')) {
    matches.push({ field: 'AMOUNT', doc_value: e.amount, movement_value: movement.amount });
  }
  if (e.payer_name !== null && !report.unreadable.includes('payer_name') && !differs.has('NAME')) {
    matches.push({ field: 'NAME', doc_value: e.payer_name, movement_value: movement.counterparty_name.slice(0, 120) });
  }
  return { doc, result: report.result, messages: report.messages, matches, discrepancies: report.discrepancies };
}

/** El expediente del que sale este pago: el asociado al movimiento o el que coincide por nombre. */
export const sourceFor = <S extends { id: string; payer_name: string }>(
  movement: { income_source_id: string | null; counterparty_name: string },
  sources: readonly S[],
): S | null =>
  sources.find((s) => s.id === movement.income_source_id) ??
  matchPayer(movement.counterparty_name, sources.map((s) => ({ name: s.payer_name, source: s })))?.source ??
  null;

const COMPARED = ['payer_name', 'amount', 'currency', 'issue_date', 'period_label'] as const;

/**
 * El modelo no siempre reporta "high" en los mismos campos. Para el caso solo importa lo dudoso: se conserva todo
 * "low" y se uniforma el resto, así el mismo documento da la misma entrada. La lectura guardada no se toca.
 */
function steadyConfidence(e: IncomeExtraction): IncomeExtraction {
  const field_confidence: IncomeExtraction['field_confidence'] = {};
  for (const f of COMPARED) if (e[f] !== null) field_confidence[f] = 'high';
  for (const [f, level] of Object.entries(e.field_confidence)) if (level === 'low') field_confidence[f] = 'low';
  return { ...e, field_confidence };
}

/** Misma forma que packages/ai/fixtures/demo.ts: así el caso del guion sale de la caché. */
export const buildCaseInput = (i: {
  movement: CaseMovement;
  source: CaseSource | null;
  docs: readonly CaseDoc[];
  matches: CaseInput['matches'];
  discrepancies: CaseInput['discrepancies'];
  userNote: string | null;
}): CaseInput => ({
  movement: {
    id: i.movement.id,
    amount: i.movement.amount,
    currency: i.movement.currency,
    counterparty_name: i.movement.counterparty_name.slice(0, 120),
    counterparty_country: i.movement.counterparty_country,
    rail: i.movement.rail,
  },
  income_source: i.source && {
    id: i.source.id,
    type: i.source.type,
    payer_name: i.source.payer_name,
    payer_country: i.source.payer_country,
    amount_expected: i.source.amount_expected,
    currency: i.source.currency,
    periodicity: i.source.periodicity,
  },
  documents: i.docs.map((d) => ({ id: d.id, kind: d.kind, extraction: d.extraction && steadyConfidence(d.extraction) })),
  matches: i.matches,
  discrepancies: i.discrepancies,
  user_note: i.userNote,
});
