import { z } from 'zod';

export const Uuid = z.uuid();
export const IsoDate = z.iso.date();
export const IsoDateTime = z.iso.datetime({ offset: true });
export const Iso2 = z.string().regex(/^[A-Z]{2}$/);
/** Periodo mensual canónico ("2026-11"). El texto visible lo arma el catálogo (F6). */
export const PeriodMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const Currency = z.enum(['USD', 'COP', 'VES']);
export const AccountCurrency = z.enum(['USD', 'COP']);
export const Money = z.object({ value: z.number(), currency: Currency }).strict();

export type Uuid = z.infer<typeof Uuid>;
export type Currency = z.infer<typeof Currency>;
export type Money = z.infer<typeof Money>;
