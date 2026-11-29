import { toCents } from '@plata-clara/core';

/** Lee montos como se escriben en Colombia ("1.234,50") y como los da un teclado ("450.5"). Null si no es claro. */
export const parseAmount = (raw: string): number | null => {
  const s = raw.trim().replace(/\s/g, '');
  let normalized: string;
  if (/^\d+$/.test(s)) normalized = s;
  else if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) normalized = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d+[.,]\d{1,2}$/.test(s)) normalized = s.replace(',', '.');
  else return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? value : null;
};

/** Texto editable de un monto leído de un documento. */
export const amountText = (value: number | null): string => (value === null ? '' : String(value).replace('.', ','));

export type SendCheck = { ok: true; value: number } | { ok: false; reason: 'empty' | 'invalid' | 'funds' };

/** `accepts` es el esquema del contrato: la app no repite ni muestra sus topes. */
export const checkSend = (raw: string, available: number | null, accepts: (value: number) => boolean): SendCheck => {
  if (raw.trim() === '') return { ok: false, reason: 'empty' };
  const value = parseAmount(raw);
  if (value === null) return { ok: false, reason: 'invalid' };
  if (available !== null && toCents(value) > toCents(available)) return { ok: false, reason: 'funds' };
  return accepts(value) ? { ok: true, value } : { ok: false, reason: 'invalid' };
};
