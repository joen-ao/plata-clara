const NBSP = '\u00A0';

/** Une cada número con su unidad ("3 h 12 min", "Bs. 24.625,00") para que nunca se partan entre renglones. */
export const glue = (text: string): string =>
  text
    .replace(/(\d) (?=(?:días?|h|min|s|%)(?![\p{L}\d]))/gu, `$1${NBSP}`)
    .replace(/(\d\u00A0(?:días?|h)) (?=\d)/g, `$1${NBSP}`)
    // El punto se queda al final del renglón anterior, nunca al comienzo del siguiente.
    .replace(/ · (?=\d+\u00A0(?:días?|h|min))/g, `${NBSP}· `)
    .replace(/Bs\. (?=\d)/g, `Bs.${NBSP}`);

/** Lo mismo en trozos: `keep` marca los que no se parten. En web el espacio sigue siendo normal. */
export const glueParts = (text: string): readonly { part: string; keep: boolean }[] =>
  glue(text)
    .split(/([^ ]*\u00A0[^ ]*)/)
    .filter((part) => part !== '')
    .map((part) => ({ part: part.replaceAll(NBSP, ' '), keep: part.includes(NBSP) }));

/** Parte un texto del catálogo en su última palabra, que va en cursiva. */
export const splitLast = (text: string): readonly [head: string, last: string] => {
  const i = text.lastIndexOf(' ') + 1;
  return [text.slice(0, i), text.slice(i)];
};

/** Anchos de Inter Bold en em, redondeados hacia arriba. */
const WIDE: Record<string, number> = { '1': 0.5, '.': 0.33, ',': 0.33, ' ': 0.25, [NBSP]: 0.25, '-': 0.47, I: 0.3, M: 0.93, W: 1.04, s: 0.56 };
const em = (text: string, spacing: number): number => [...text].reduce((sum, c) => sum + (WIDE[c] ?? (/\d/.test(c) ? 0.66 : 0.76)) + spacing, 0);

export const textWidth = (text: string, size: number): number => em(text, -0.05) * size;

/** El tamaño más grande, hasta `max`, con el que el texto cabe en un renglón. */
export const fitSize = (text: string, max: number, room: number, scale = 1, spacing = -0.05): number =>
  Math.max(12, Math.min(max, Math.floor(room / (Math.max(em(text, spacing), 0.1) * Math.min(Math.max(scale, 1), AMOUNT_SCALE)))));

/** Tope de letra grande en montos: más haría que no cupieran en un renglón. */
export const AMOUNT_SCALE = 1.3;
