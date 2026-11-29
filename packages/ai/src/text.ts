import { createHash } from 'node:crypto';

export const sha256 = (data: string | Uint8Array): string =>
  createHash('sha256').update(data).digest('hex');

/** Minúsculas, sin tildes, sin puntuación, espacios colapsados (F7 §7). */
export const normalizeText = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const UNITS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veinticinco: 25, treinta: 30,
  cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100,
  doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600,
  setecientos: 700, ochocientos: 800, novecientos: 900,
};

/** Números que la persona realmente dijo (cifras o palabras). Sirve para descartar montos inventados. */
export function numbersIn(text: string): Set<number> {
  const found = new Set<number>();
  for (const [raw] of text.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const asDecimal = raw.replace(/[.,](?=\d{3}(?:\D|$))/g, '').replace(',', '.');
    found.add(Number(asDecimal));
  }
  let total = 0;
  let chunk = 0;
  let open = false;
  const flush = () => {
    if (open) found.add(total + chunk);
    total = 0;
    chunk = 0;
    open = false;
  };
  for (const word of normalizeText(text).split(' ')) {
    const unit = UNITS[word];
    if (unit !== undefined) {
      chunk += unit;
      open = true;
    } else if (word === 'mil') {
      total += (chunk || 1) * 1000;
      chunk = 0;
      open = true;
    } else if (word !== 'y') flush();
  }
  flush();
  return found;
}

/** JSON con llaves ordenadas. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Reemplaza cada UUID por su posición de aparición: dos casos iguales salvo ids dan el mismo texto. */
export function canonicalizeIds(value: unknown): string {
  const seen = new Map<string, string>();
  return canonicalJson(value).replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
    (id) => {
      const key = id.toLowerCase();
      const alias = seen.get(key) ?? `id:${seen.size + 1}`;
      seen.set(key, alias);
      return alias;
    },
  );
}
