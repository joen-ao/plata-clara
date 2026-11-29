import { z } from 'zod';
import { Currency, IsoDate, IsoDateTime, PeriodMonth } from '../schemas/common';
import { Relationship } from '../schemas/enums';
import { DocRequirement } from '../schemas/holds';
import { toCents } from '../money';
import { bogotaParts } from '../time';

/** Canales posibles. No existe `whatsapp`: Belo nunca escribe por ahí. */
export const Channel = z.enum(['in_app', 'push', 'sms', 'family_card']);
export type Channel = z.infer<typeof Channel>;

const hasControlChars = (s: string) => {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    // Controles, anchos cero y marcas bidireccionales: servirían para disfrazar texto.
    if (c < 0x20 || (c >= 0x7f && c <= 0x9f)) return true;
    if ((c >= 0x200b && c <= 0x200f) || (c >= 0x2028 && c <= 0x202e)) return true;
    if ((c >= 0x2060 && c <= 0x2069) || c === 0xfeff) return true;
  }
  return false;
};

const URL_LIKE = /:\/\/|www\.|[a-z0-9\u00c0-\u024f]\.[a-z]{2,}/i;

/** Nombre que viene de la usuaria, de sus documentos o del movimiento. */
export const PersonName = z
  .string()
  .max(80)
  .refine((s) => s.trim().length > 0, { error: 'nombre vacío' })
  .refine((s) => !hasControlChars(s), { error: 'caracteres no imprimibles' })
  .refine((s) => !URL_LIKE.test(s), { error: 'contiene una URL' })
  .refine((s) => !/\d{5,}/.test(s), { error: 'más de 4 dígitos seguidos' })
  .refine((s) => !s.includes('@'), { error: 'contiene @' });

export const NoticeCode = z.string().regex(/^[A-Z]{3,8}-\d{2}$/);

/** Tipos de campo del catálogo. A propósito no existe un tipo "texto libre". */
export const FIELD_SCHEMAS = {
  money: z.object({ value: z.number().nonnegative().max(1e12), currency: Currency }).strict(),
  period: PeriodMonth,
  datetime: IsoDateTime,
  date: IsoDate,
  /** Minutos enteros. */
  duration: z.number().int().nonnegative().max(525_600),
  int: z.number().int().nonnegative().max(1e9),
  person_name: PersonName,
  /** Documento completo: los DOC_* con periodo o pagador necesitan sus campos para mostrarse. */
  doc_ref: DocRequirement,
  notice_code: NoticeCode,
  relationship_label: Relationship,
  trm: z.number().positive().max(100_000),
} as const;

export type FieldType = keyof typeof FIELD_SCHEMAS;
export type FieldValues = { [K in FieldType]: z.infer<(typeof FIELD_SCHEMAS)[K]> };

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
] as const;
const monthName = (m: number) => MONTHS[m - 1] ?? '';
const shortMonth = (m: number) => monthName(m).slice(0, 3);

const CURRENCY_PREFIX: Record<Currency, string> = { USD: 'US$', COP: 'COP$', VES: 'Bs. ' };
const group = (digits: string) => digits.replace(/\B(?=(\d{3})+$)/g, '.');

const formatDecimal = (value: number): string => {
  const cents = toCents(value);
  return `${group(String(Math.floor(cents / 100)))},${String(cents % 100).padStart(2, '0')}`;
};

const formatDuration = (minutes: number): string => {
  if (minutes < 1) return 'menos de 1 min';
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  const parts = [d > 0 ? `${d} ${d === 1 ? 'día' : 'días'}` : '', h > 0 ? `${h} h` : '', m > 0 ? `${m} min` : ''];
  return parts.filter((p) => p !== '').join(' ');
};

/** El SPEC solo fija "hermano"; el resto es neutro porque el dato no trae género. */
const RELATIONSHIP_LABEL: Record<z.infer<typeof Relationship>, string> = {
  sibling: 'hermano',
  parent: 'mamá o papá',
  child: 'hijo o hija',
  partner: 'pareja',
  other_family: 'familiar',
};

/** Formateadores a mano: Hermes no garantiza Intl con ICU completo. */
export const FORMATTERS: { [K in Exclude<FieldType, 'doc_ref'>]: (v: FieldValues[K]) => string } = {
  money: ({ value, currency }) => `${CURRENCY_PREFIX[currency]}${formatDecimal(value)}`,
  period: (p) => `${monthName(Number(p.slice(5, 7)))} de ${p.slice(0, 4)}`,
  datetime: (iso) => {
    const { month, day, hour, minute } = bogotaParts(iso);
    return `${day} ${shortMonth(month)} ${hour}:${String(minute).padStart(2, '0')}`;
  },
  date: (d) => `${Number(d.slice(8, 10))} ${shortMonth(Number(d.slice(5, 7)))} ${d.slice(0, 4)}`,
  duration: formatDuration,
  int: (n) => group(String(n)),
  person_name: (s) => s.trim(),
  notice_code: (s) => s,
  relationship_label: (r) => RELATIONSHIP_LABEL[r],
  trm: formatDecimal,
};
