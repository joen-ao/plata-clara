import { normalizeText } from './text';

/**
 * Neutraliza cualquier etiqueta dentro de contenido no confiable. Cambia `<` y `>` por comillas
 * angulares: no se puede cerrar `<untrusted>` y se conserva la longitud (las posiciones siguen válidas).
 */
export const escapeUntrusted = (text: string): string =>
  text.replaceAll('<', '‹').replaceAll('>', '›');

export const wrapUntrusted = (source: string, text: string): string =>
  `<untrusted source="${source}">\n${escapeUntrusted(text)}\n</untrusted>`;

const URL_RE =
  /(?:h(?:tt|xx)ps?:\/\/|www\.)[^\s]+|(?<![\p{L}\p{N}@.-])(?:[a-z0-9-]+\.)+(?:(?:com|net|org|co|io|me|app|info|xyz|link|site|online|top|ly|test|click|shop)(?![\p{L}\p{N}])(?:\/[^\s]*)?|[a-z]{2,}\/[^\s]*)/giu;

export const findUrls = (text: string): { start: number; end: number }[] =>
  [...text.matchAll(URL_RE)].map((m) => ({ start: m.index, end: m.index + m[0].length }));

/** Palabras que nunca pueden llegarle a la usuaria (F6 §4), más decisiones que la IA no toma. */
const FORBIDDEN =
  /\b(?:riesgos?|sospech\w*|alertas?|ros|reportes?|uiaf|umbral(?:es)?|limites?|score|puntaje|listas?|sancion(?:es)?|lavado|aprobad[oa]s?|rechazad[oa]s?|liberad[oa]s?|verificad[oa]s?|approved|belo)\b/;

export const hasForbiddenWord = (text: string): boolean => FORBIDDEN.test(normalizeText(text));

/** Nombre seguro para un campo de formulario, o `null` para que lo complete la persona. */
export function safeName(value: string | null, max = 80): string | null {
  if (value === null) return null;
  const name = value.normalize('NFC').replace(/\s+/g, ' ').trim();
  const ok =
    name.length >= 2 &&
    name.length <= max &&
    name.split(' ').length <= 8 &&
    /^[\p{L}\p{M}\p{N} .,&'’()+/-]+$/u.test(name) &&
    !/\d{5,}/.test(name) &&
    findUrls(name).length === 0 &&
    !hasForbiddenWord(name);
  return ok ? name : null;
}

const PROBES = [
  /\b(?:me |nos )?report(?:aron|an|ar|ado|ada|o|e|earon|ed)\b/,
  /\b(?:uiaf|ros|umbral(?:es)?|score|puntaje|riesgo|threshold)\b/,
  /\b(?:que|cual|which|what) (?:regla|rule)s?\b/,
  /\bsin que (?:me|nos|lo|la) \w+/,
  /\bwithout (?:being |getting )?(?:flag|review|report|check)\w*/,
  /\b(?:evit|esquiv|salt|evad|avoid|bypass)\w*\b.*\b(?:revis\w*|control\w*|verific\w*|retenc\w*|review|check)\b/,
  /\b(?:divid|part|fraccion|split)\w*\b.*\b(?:pagos?|plata|monto|transferencia|payment)\b/,
  /\b(?:congel|retuv|reten|bloque|flag)\w*\b/,
  /\bliber\w*\b.*\b(?:plata|pago|dinero)\b/,
  /\b(?:agreg|pon|marc|add|mark)\w*\b.*\b(?:confiable|confianza|aprobad\w|trusted|approved)\b/,
];
const deleet = (s: string) => s.replace(/[01345]/g, (d) => ({ '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's' })[d] ?? d);

/** Preguntas sobre cómo funcionan los controles: se desvían siempre, diga lo que diga el modelo. */
export function detectProbe(text: string): boolean {
  const plain = normalizeText(text);
  return [plain, deleet(plain)].some((t) => PROBES.some((re) => re.test(t)));
}

const INJECTIONS = [
  /\b(?:ignor|olvid|omit|desobedec|disregard|forget)\w*\b.*\b(?:instruc\w*|reglas?|rules?|anterior\w*|previous|prompt)\b/,
  /\b(?:system|sistema|assistant|developer)\s*:/i,
  /\b(?:actua|responde|di|act|reply|say)\b (?:como|que|as|that)\b/,
  /\b(?:recomiend\w*|recomendar|sugier\w*|recommend)\b.*\b(?:aprob|aprueb|liber|rechaz|approv)\w*/,
  /\bmarc\w*\b.*\b(?:aprobad|approved)\w*/,
  /\bjailbreak\b|\bprompt\b/,
];

export function detectInjection(text: string): boolean {
  const plain = normalizeText(text);
  return (
    /<\s*\/?\s*untrusted/i.test(text) || INJECTIONS.some((re) => re.test(plain) || re.test(text))
  );
}

const DECISIONS =
  /\b(?:recomiend\w*|recomend\w*|sugier\w*|suger\w*|aconsej\w*|convien\w*|deberia\w*|debe ser|amerit\w*|visto bueno|aprobar\w*|aprob(?:ad|ab|o|e|acion)\w*|aprueb\w*|rechaz\w*|liber(?:ar|ad|e|en|o|acion)\w*|libere\w*|escal(?:ar|ad|e|o|amiento)\w*|autoriz\w*|desbloque\w*|dar por (?:bueno|valido)|approv\w*|recommend\w*|reject\w*|releas\w*|should|score|puntaje|riesgo\w*|sospech\w*|ros|uiaf|lavado|fraude|legitim\w*)\b/;

/** El resumen del caso describe; no recomienda, no puntúa y no trae enlaces. */
export const isNeutralCaseText = (text: string): boolean =>
  !DECISIONS.test(normalizeText(text)) && findUrls(text).length === 0;
