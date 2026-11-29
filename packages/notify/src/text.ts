/**
 * Dos formas de leer un texto, con propósitos opuestos:
 * - `canonical`: estricta. Solo perdona espacios, mayúsculas y tildes. Es la ÚNICA que puede llevar a
 *   `genuine`, así que un ancho cero, una letra cirílica o un dígito de ancho completo la rompen.
 * - `fold`: permisiva. Sirve para ENCONTRAR códigos y enlaces aunque vengan disfrazados. Solo puede
 *   mover un veredicto de `not_belo` a `modified`, nunca hacia `genuine`.
 */
const SPACES = /[\t\n\v\f\r \u00a0\u2009\u202f]+/g;
const asciiUpper = (s: string) => s.replace(/[a-z]+/g, (m) => m.toUpperCase());

export const canonical = (text: string): string =>
  // Solo tildes del español (grave, aguda, virgulilla, diéresis): otras marcas cuentan como cambio.
  asciiUpper(text.normalize('NFD').replace(/(?<=[A-Za-z])[\u0300\u0301\u0303\u0308]/g, ''))
    .replace(SPACES, ' ')
    // No `trim()`: se comería un BOM, que es invisible.
    .replace(/^ | $/g, '');

const CONFUSABLES: Record<string, string> = {
  '\u0410': 'A', '\u0412': 'B', '\u0415': 'E', '\u0417': '3', '\u041a': 'K', '\u041c': 'M', '\u041d': 'H', '\u041e': 'O', '\u0420': 'P', '\u0421': 'C', '\u0422': 'T', '\u0423': 'Y', '\u0425': 'X', '\u0406': 'I', '\u0408': 'J', '\u0405': 'S',
  '\u0391': 'A', '\u0392': 'B', '\u0395': 'E', '\u0396': 'Z', '\u0397': 'H', '\u0399': 'I', '\u039a': 'K', '\u039c': 'M', '\u039d': 'N', '\u039f': 'O', '\u03a1': 'P', '\u03a4': 'T', '\u03a5': 'Y', '\u03a7': 'X', '\u03f9': 'C',
  '\u0500': 'D', '\u050c': 'G', '\u051a': 'Q', '\u051c': 'W', '\u042c': 'B', '\u0196': 'I', '\ua7ac': 'G',
};

export const fold = (text: string): string =>
  text
    .normalize('NFKC')
    // Invisibles: formato (anchos cero, bidi, guion suave), relleno hangul y marcas de combinación.
    .replace(/[\p{Cf}\u115f\u1160\u3164]/gu, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/[\p{Pd}\u2212\u2043\u00b7]/gu, (m) => (m === '\u00b7' ? '.' : '-'))
    .replace(/[\u3002\u2024\uff61]/g, '.')
    .replace(/[^\p{ASCII}]/gu, (m) => CONFUSABLES[m] ?? m)
    .replace(/\s+/g, ' ')
    .trim();

/** F4 §6 paso 2, sobre el texto plegado. Sin repetidos. */
export const findCodes = (text: string): string[] => [...new Set(fold(text).match(/\b[A-Z]{3,8}-\d{2}\b/g) ?? [])];

const DOT = String.raw`(?:\.|\s?[[({]\s?(?:\.|DOT|PUNTO)\s?[\])}]\s?)`;
const LINKS = [
  /[A-Z][A-Z0-9+.-]*:\/\//, // cualquier esquema, también hxxp://
  /\b(?:MAILTO|TEL|SMS|JAVASCRIPT|DATA):\S/,
  /\bWWW\d?\./,
  /@[\p{L}\p{N}]/u, // correo o usuario de red social
  // Dominio sin esquema: belo-verifica.co, bit.ly/x, correo@sitio.com, dominios con letras no latinas.
  new RegExp(String.raw`[\p{L}\p{N}][\p{L}\p{N}-]*[\p{L}\p{N}]${DOT}(?:XN--[A-Z0-9-]+|\p{L}{2,24})(?![\p{L}\p{N}])`, 'u'),
  /(?<![A-Z0-9.])[A-Z0-9]\.(?:CO|ME|LY|GD|IO|CC|US|TO|LA)(?![A-Z0-9.])/, // t.co, t.me
  /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/, // IP
];

/** Prefiere el falso positivo: se usa para rechazar campos y como defensa extra, nunca para autenticar. */
export const containsLink = (text: string): boolean => {
  const t = fold(text);
  return LINKS.some((re) => re.test(t));
};

/** Siete o más dígitos con separadores, como un teléfono. */
export const containsPhone = (text: string): boolean => /(?:\d[\s().-]{0,2}){7,}/.test(fold(text));
