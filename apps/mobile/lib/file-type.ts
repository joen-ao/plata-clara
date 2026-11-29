export type Mime = 'image/jpeg' | 'image/png' | 'application/pdf';

/** Mismo tope del bucket `documents`. */
const MAX_BYTES = 10 * 1024 * 1024;
const SIGNATURES: readonly [Mime, readonly number[]][] = [
  ['image/jpeg', [0xff, 0xd8, 0xff]],
  ['image/png', [0x89, 0x50, 0x4e, 0x47]],
  ['application/pdf', [0x25, 0x50, 0x44, 0x46]],
];

/** El tipo sale de los bytes, no del nombre ni de lo que diga el selector. */
export const checkFile = (bytes: ArrayBuffer): { ok: true; mime: Mime } | { ok: false; reason: 'format' | 'too_big' } => {
  if (bytes.byteLength > MAX_BYTES) return { ok: false, reason: 'too_big' };
  const head = new Uint8Array(bytes.slice(0, 8));
  const found = SIGNATURES.find(([, sig]) => sig.every((b, i) => head[i] === b));
  return found ? { ok: true, mime: found[0] } : { ok: false, reason: 'format' };
};
