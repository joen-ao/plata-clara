/** Sufijos societarios que no distinguen a un pagador. */
const SUFFIXES = new Set(['llc', 'inc', 'corp', 'ltd', 'ltda', 'sas', 'sa', 'spa']);

export const MATCH_THRESHOLD = 0.92;

/** Minúsculas, sin tildes, sin puntuación y sin sufijos LLC/SAS. */
export const normalizeName = (name: string): string => {
  const tokens = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    // "S.A.S." → "sas", "O'Neil" → "oneil"
    .replace(/[.'’`]/g, '')
    .replace(/[!-/:-@[-`{-~\u00a1-\u00bf\u2000-\u206f\s]+/g, ' ')
    .trim()
    .split(' ');
  while (tokens.length > 1 && SUFFIXES.has(tokens[tokens.length - 1] ?? '')) tokens.pop();
  return tokens.join(' ');
};

const jaro = (a: string, b: string): number => {
  if (a === b) return a.length > 0 ? 1 : 0;
  if (a.length === 0 || b.length === 0) return 0;
  const reach = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const usedB = new Array<boolean>(b.length).fill(false);
  const matchedA: string[] = [];
  for (let i = 0; i < a.length; i++) {
    const end = Math.min(b.length, i + reach + 1);
    for (let j = Math.max(0, i - reach); j < end; j++) {
      if (!usedB[j] && a[i] === b[j]) {
        usedB[j] = true;
        matchedA.push(a.charAt(i));
        break;
      }
    }
  }
  const m = matchedA.length;
  if (m === 0) return 0;
  const matchedB = b.split('').filter((_, j) => usedB[j]);
  const transpositions = matchedA.filter((c, i) => c !== matchedB[i]).length / 2;
  return (m / a.length + m / b.length + (m - transpositions) / m) / 3;
};

/** Jaro-Winkler estándar (p = 0,1; prefijo máximo 4). */
export const jaroWinkler = (a: string, b: string): number => {
  const base = jaro(a, b);
  let prefix = 0;
  while (prefix < 4 && prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;
  return base + prefix * 0.1 * (1 - base);
};

/**
 * Mejor candidato que coincide con el nombre, o null. Igualdad normalizada o Jaro-Winkler ≥ 0,92.
 * Es coincidencia documental: no decide si un pagador es de confianza.
 */
export const matchPayer = <T extends string | { readonly name: string }>(
  name: string,
  candidates: readonly T[],
): T | null => {
  const target = normalizeName(name);
  if (target === '') return null;
  let best: { candidate: T; score: number } | null = null;
  for (const candidate of candidates) {
    const other = normalizeName(typeof candidate === 'string' ? candidate : candidate.name);
    const score = other === '' ? 0 : jaroWinkler(target, other);
    if (score >= MATCH_THRESHOLD && score > (best?.score ?? 0)) best = { candidate, score };
  }
  return best?.candidate ?? null;
};
