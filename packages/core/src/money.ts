/** Redondeo decimal "half-up" a centavos, sin el sesgo binario de 1.005 * 100. */
export const toCents = (value: number): number => {
  if (!Number.isFinite(value)) throw new RangeError('Monto no finito');
  const abs = Math.abs(value);
  const text = String(abs);
  // Con notación exponencial no se puede anteponer "e2": basta la multiplicación directa.
  const cents = Math.round(text.includes('e') ? abs * 100 : Number(`${text}e2`));
  return value < 0 ? -cents : cents;
};

export const fromCents = (cents: number): number => cents / 100;
