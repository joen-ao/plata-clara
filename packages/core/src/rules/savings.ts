import { fromCents, toCents } from '../money';

const PERCENT = 10;

/** Regla fija del 10 % con redondeo "half-up" a centavos. No es un consejo personalizado. */
export const suggestSavings = (amount: number): { percent: 10; amount: number } => {
  if (!Number.isFinite(amount) || amount <= 0) throw new RangeError('El monto debe ser positivo');
  return { percent: PERCENT, amount: fromCents(Math.floor((toCents(amount) + 5) / 10)) };
};
