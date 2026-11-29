// Pone login y contraseña a los roles de servicio, tomados de sus URLs en .env.local.
import postgres from 'postgres';
import { z } from 'zod';
import { loadEnv, ROLE_URLS } from './lib/env';

const env = loadEnv(
  z.object({
    DATABASE_URL: z.string().min(1),
    ...Object.fromEntries(Object.values(ROLE_URLS).map((k) => [k, z.string().min(1)])),
  }),
) as Record<string, string>;

const sql = postgres(env['DATABASE_URL'] ?? '', { max: 1, prepare: false });
for (const [role, key] of Object.entries(ROLE_URLS)) {
  const url = new URL(env[key] ?? '');
  // En el pooler de Supabase el usuario es `rol.ref-del-proyecto`.
  if (url.username.split('.')[0] !== role) throw new Error(`${key} debe usar el rol ${role}`);
  if (url.password.length < 20) throw new Error(`${key}: contraseña demasiado corta`);
  const [row] = await sql`select format('alter role %I login password %L', ${role}::text, ${decodeURIComponent(url.password)}::text) as q`;
  await sql.unsafe(String(row?.['q']));
  console.log(`${role}: login activado`);
}
await sql.end();
