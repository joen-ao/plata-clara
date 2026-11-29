import { randomUUID } from 'node:crypto';
import { BeloError, type BeloToolInput, type Preview } from '@plata-clara/core';

/** Tasas y comisión INVENTADAS para la demo. No son cotizaciones reales. */
const MOCK_RATES: Record<string, number> = { 'USD>VES': 250, 'USD>COP': 4000 };
const MOCK_FEE_USD = 1.5;
const TTL_MS = 60_000;
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function mockPreview(i: BeloToolInput<'belo_preview_transfer'>, now = new Date()): Preview {
  const rate = MOCK_RATES[`${i.from_currency}>${i.to_currency}`];
  if (rate === undefined || i.amount <= MOCK_FEE_USD) throw new BeloError('INVALID_INPUT');
  return {
    preview_id: randomUUID(),
    rate,
    fee: MOCK_FEE_USD,
    receive_amount: round2((i.amount - MOCK_FEE_USD) * rate),
    expires_at: new Date(now.getTime() + TTL_MS).toISOString(),
    simulated: true,
  };
}
