import { shiftMonth } from '../time';

/** Meses seguidos con ingresos hasta el último de la serie (orden cronológico). */
export const consecutiveMonths = (totals: readonly number[]): number => {
  let n = 0;
  for (let i = totals.length - 1; i >= 0 && (totals[i] ?? 0) > 0; i--) n++;
  return n;
};

/** Ventana de `count` meses que termina en `endMonth`; un mes sin datos queda en null (barra vacía). */
export const monthWindow = <T extends { readonly month: string }>(
  rows: readonly T[],
  endMonth: string,
  count: number,
): { month: string; row: T | null }[] =>
  Array.from({ length: count }, (_, i) => {
    const month = shiftMonth(endMonth, i - count + 1);
    return { month, row: rows.find((r) => r.month === month) ?? null };
  });
