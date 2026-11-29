import { fold } from './text';
import { WORDLIST_ES } from './wordlist-es';

/**
 * Códigos dictados: "mango 42", "mango cuarenta y dos", "mango guion 42". Solo palabras de WORDLIST_ES y solo 10–99.
 * Aquí no se decide nada: esto escribe el código como lo guarda el registro, y el registro responde.
 */
const WORDS: ReadonlySet<string> = new Set(WORDLIST_ES.map((w) => w.toUpperCase()));
const UNITS = ['UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
const TENS = ['DIEZ', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const SINGLE: ReadonlyMap<string, number> = new Map([
  ...['ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'].map((w, i) => [w, 11 + i] as const),
  ...UNITS.map((u, i) => [`VEINTI${u}`, 21 + i] as const),
]);
/** "sal 20 mil" es una cifra, no un código. */
const SCALE: ReadonlySet<string> = new Set(['MIL', 'MILLON', 'MILLONES', 'CIEN', 'CIENTO', 'CIENTOS']);

const PUNCT = String.raw`[.,;:!?¡¿"'“”‘’«»()\[\]…\-–—]`;
/** La puntuación entre dos dígitos es parte del número: "20.000" no es un 20. */
const PUNCTUATION = new RegExp(String.raw`(?<!\d)${PUNCT}+|${PUNCT}+(?!\d)`, 'g');

function numberAt(tokens: readonly string[], i: number): { n: number; length: number } | null {
  const t = tokens[i] ?? '';
  if (/^[1-9]\d$/.test(t)) return { n: Number(t), length: 1 };
  const single = SINGLE.get(t);
  if (single !== undefined) return { n: single, length: 1 };
  const tens = TENS.indexOf(t) + 1;
  if (tens === 0) return null;
  const unit = tokens[i + 1] === 'Y' ? UNITS.indexOf(tokens[i + 2] ?? '') + 1 : 0;
  return unit > 0 ? { n: tens * 10 + unit, length: 3 } : { n: tens * 10, length: 1 };
}

/** `upper`: texto ya en mayúsculas y sin tildes (de `canonical` o de `fold`). */
export function spoken(upper: string): { text: string; codes: string[] } {
  const tokens = upper.replace(PUNCTUATION, ' ').split(' ').filter((t) => t !== '');
  const out: string[] = [];
  const codes = new Set<string>();
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i] ?? '';
    out.push(word);
    if (!WORDS.has(word)) continue;
    const at = tokens[i + 1] === 'GUION' ? i + 2 : i + 1;
    const number = numberAt(tokens, at);
    if (!number || SCALE.has(tokens[at + number.length] ?? '')) continue;
    codes.add(`${word}-${number.n}`);
    out.push(String(number.n));
    i = at + number.length - 1;
  }
  return { text: out.join(' '), codes: [...codes] };
}

/** Encuentra códigos aunque vengan disfrazados; igual que `findCodes`, nunca basta para `genuine`. */
export const findSpokenCodes = (text: string): string[] => spoken(fold(text)).codes;
