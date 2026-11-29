import type { ComparedValue } from './schemas';

// Node y el navegador usan distintos espacios duros; se unifican para que la hidratación coincida.
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');
const TZ = 'America/Bogota';

export const money = (m: { value: number; currency: string }) =>
  m.currency === 'USD'
    ? `US$${plain(new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(m.value))}`
    : `${m.currency} ${plain(new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(m.value))}`;

export const duration = (minutes: number) => {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  if (h < 48) return minutes % 60 === 0 ? `${h} h` : `${h} h ${minutes % 60} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
};

export const dateTime = (iso: string) =>
  plain(new Intl.DateTimeFormat('es-CO', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)));

export const time = (iso: string) =>
  plain(new Intl.DateTimeFormat('es-CO', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(iso)));

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const period = (p: string) => {
  const [y, m] = p.split('-');
  return `${MONTHS[Number(m) - 1] ?? p} de ${y ?? ''}`.trim();
};

/** Los únicos números sueltos son montos, en la moneda del pago. */
export const compared = (v: ComparedValue, currency = 'USD') => {
  if (v === null) return '—';
  if (typeof v === 'object') return money(v);
  if (typeof v === 'number') return money({ value: v, currency });
  if (typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)) return period(v);
  return String(v);
};
