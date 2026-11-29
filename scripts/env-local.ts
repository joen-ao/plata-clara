// Crea .env.local para Supabase local. Nunca sobrescribe uno existente.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';

const target = '.env.local';
if (existsSync(target)) throw new Error('.env.local ya existe; no se toca.');
const status = z
  .object({ DB_URL: z.string(), API_URL: z.string(), ANON_KEY: z.string(), SERVICE_ROLE_KEY: z.string() })
  .parse(JSON.parse(execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })));
const secret = () => randomBytes(24).toString('hex');
const asRole = (role: string) => {
  const u = new URL(status.DB_URL);
  u.username = role;
  u.password = secret();
  return u.toString();
};
const values: Record<string, string> = {
  BELO_ADAPTER: 'mock',
  DEMO_MODE: 'seed',
  DEMO_KEY: secret(),
  DEMO_USER_PASSWORD: secret(),
  DEMO_ANALYST_PASSWORD: secret(),
  NOTICE_HMAC_SECRET: randomBytes(32).toString('hex'),
  AI_CACHE_MODE: 'read',
  // Modelo con el que se grabó la caché de demo; sin clave no se llama a nadie.
  ANTHROPIC_MODEL: 'claude-opus-5-5',
  // Dato público, sin llave. Verificado el 2026-11-29: campos `valor` y `vigenciadesde`.
  TRM_SOURCE_URL: 'https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciadesde%20DESC',
  SUPABASE_URL: status.API_URL,
  SUPABASE_ANON_KEY: status.ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
  DATABASE_URL: status.DB_URL,
  BELO_MOCK_DATABASE_URL: asRole('pc_belo_mock'),
  CONSOLE_DATABASE_URL: asRole('pc_console'),
  COMPLIANCE_DATABASE_URL: asRole('pc_compliance'),
  USER_AGENT_DATABASE_URL: asRole('pc_user_agent'),
  EXPO_PUBLIC_API_URL: 'http://127.0.0.1:3000',
  EXPO_PUBLIC_SUPABASE_URL: status.API_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
};
const keys = readFileSync('.env.example', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => l.split('=')[0] ?? '');
writeFileSync(target, keys.map((k) => `${k}=${values[k] ?? ''}`).join('\n') + '\n', { mode: 0o600 });
console.log(`${target} creado (${keys.length} variables)`);
