import { message, type RenderedMessage } from '../catalog';
import { Currency, type Money } from '../schemas/common';
import type { IncomeExtraction } from '../schemas/income';
import { toCents } from '../money';
import { bogotaMonth, shiftMonth } from '../time';
import { matchPayer } from './match-payer';

export interface CoherenceMovement {
  readonly amount: number;
  readonly currency: Money['currency'];
  readonly occurred_at: string;
  readonly counterparty_name: string;
}

export type Discrepancy =
  | { code: 'AMOUNT'; doc_value: { value: number; currency: string }; movement_value: Money }
  | { code: 'PERIOD'; doc_value: string; movement_value: string }
  | { code: 'NAME'; doc_value: string; movement_value: string };

export type UnreadableField = 'amount' | 'payer_name';

/** F2 §7: monto o nombre ausentes o con confianza baja no se comparan; se marcan ilegibles. */
export const unreadableFields = (extraction: IncomeExtraction): UnreadableField[] =>
  (['amount', 'payer_name'] as const).filter(
    (f) => extraction[f] === null || extraction.field_confidence[f] === 'low',
  );

/** Tolerancia de coherencia documental: max(1 unidad, 1 % del pago). Nunca se muestra. */
const amountsDiffer = (docAmount: number, movementAmount: number): boolean => {
  const movement = toCents(movementAmount);
  const diff = Math.abs(toCents(docAmount) - movement);
  return diff * 100 > Math.max(100 * 100, movement);
};

/** Comparación determinística documento vs. movimiento (F2 §6). Sin IA ni señales de riesgo. */
export const checkCoherence = (
  extraction: IncomeExtraction,
  movement: CoherenceMovement,
  payerContacts: readonly { readonly name: string }[],
): Discrepancy[] => {
  const unreadable = unreadableFields(extraction);
  const out: Discrepancy[] = [];

  if (extraction.amount !== null && !unreadable.includes('amount')) {
    // Sin moneda en el documento solo se compara el valor.
    const currency = extraction.currency?.toUpperCase() ?? movement.currency;
    if (currency !== movement.currency || amountsDiffer(extraction.amount, movement.amount)) {
      out.push({
        code: 'AMOUNT',
        doc_value: { value: extraction.amount, currency },
        movement_value: { value: movement.amount, currency: movement.currency },
      });
    }
  }

  const docPeriod = extraction.period_label ?? extraction.issue_date?.slice(0, 7) ?? null;
  if (docPeriod !== null) {
    const paymentMonth = bogotaMonth(movement.occurred_at);
    if (docPeriod !== paymentMonth && docPeriod !== shiftMonth(paymentMonth, -1)) {
      out.push({ code: 'PERIOD', doc_value: docPeriod, movement_value: paymentMonth });
    }
  }

  if (extraction.payer_name !== null && !unreadable.includes('payer_name')) {
    const known = [movement.counterparty_name, ...payerContacts.map((c) => c.name)];
    if (matchPayer(extraction.payer_name, known) === null) {
      out.push({ code: 'NAME', doc_value: extraction.payer_name, movement_value: movement.counterparty_name });
    }
  }
  return out;
};

const discrepancyMessage = (d: Discrepancy): RenderedMessage => {
  switch (d.code) {
    case 'AMOUNT':
      return message('MSG_DOC_MISMATCH_AMOUNT', {
        doc_amount: { value: d.doc_value.value, currency: Currency.parse(d.doc_value.currency) },
        movement_amount: d.movement_value,
      });
    case 'PERIOD':
      return message('MSG_DOC_MISMATCH_PERIOD', { doc_period: d.doc_value, movement_period: d.movement_value });
    case 'NAME':
      return message('MSG_DOC_MISMATCH_NAME', { doc_name: d.doc_value, payer_name: d.movement_value });
  }
};

export interface CoherenceReport {
  /** `mismatch` gana sobre `unreadable`: siempre se puede "Enviar igual". */
  result: 'ok' | 'mismatch' | 'unreadable';
  discrepancies: Discrepancy[];
  unreadable: UnreadableField[];
  messages: RenderedMessage[];
}

/** Resultado listo para `POST /api/holds/:id/documents`: solo IDs `MSG_DOC_*` con campos. */
export const coherenceReport = (
  extraction: IncomeExtraction,
  movement: CoherenceMovement,
  payerContacts: readonly { readonly name: string }[],
): CoherenceReport => {
  const discrepancies = checkCoherence(extraction, movement, payerContacts);
  const unreadable = unreadableFields(extraction);
  const messages: RenderedMessage[] = [];
  let unshowable = unreadable.length > 0;
  for (const d of discrepancies) {
    try {
      messages.push(discrepancyMessage(d));
    } catch {
      // Valor que el catálogo no admite (moneda fuera del enum, nombre con URL…): no se muestra.
      unshowable = true;
    }
  }
  if (unshowable) messages.push(message('MSG_DOC_UNREADABLE', {}));
  if (messages.length === 0) messages.push(message('MSG_DOC_OK', {}));
  const result = discrepancies.length > 0 ? 'mismatch' : unreadable.length > 0 ? 'unreadable' : 'ok';
  return { result, discrepancies, unreadable, messages };
};
