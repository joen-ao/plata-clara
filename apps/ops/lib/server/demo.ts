import 'server-only';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';

type Env = Record<string, string | undefined>;

export const isDemo = (env: Env = process.env) => env['DEMO_MODE'] === 'seed';

const digest = (s: string) => createHash('sha256').update(s, 'utf8').digest();

/** Tiempo constante, también si las longitudes difieren. Sin clave configurada nadie pasa. */
export function validDemoKey(given: string | null, env: Env = process.env): boolean {
  const expected = env['DEMO_KEY'];
  if (!expected || expected.length < 16 || given === null) return false;
  return timingSafeEqual(digest(given), digest(expected));
}

export const newApprovalCode = () => randomInt(0, 1_000_000).toString().padStart(6, '0');
