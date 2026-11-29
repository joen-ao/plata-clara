import { readdir, readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import postgres from 'postgres';
import type { z } from 'zod';
import { noticeSecretFromEnv, seedWelcomeNotices } from '../../packages/notify/src/index';
import type { ScriptEnv } from './env';
import { twinEvidence, twinFile } from './twin-evidence';

const id = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
export const DEMO_IDS = {
  yorgelis: id(1),
  gemela: id(2),
  analista: '20000000-0000-4000-8000-000000000001',
  hold: (n: number) => `14000000-0000-4000-8000-00000000000${n}`,
  movement: (n: number) => `13000000-0000-4000-8000-00000000000${n}`,
  case: (n: number) => `15000000-0000-4000-8000-00000000000${n}`,
};

const AUTH_USERS = [
  { id: id(1), email: 'yorgelis.demo@plataclara.test' },
  { id: id(2), email: 'gemela.demo@plataclara.test' },
  { id: id(3), email: 'relleno3.demo@plataclara.test' },
  { id: id(4), email: 'relleno4.demo@plataclara.test' },
  { id: id(5), email: 'relleno5.demo@plataclara.test' },
  { id: DEMO_IDS.analista, email: 'analista.demo@plataclara.test', role: 'analyst' },
];

export async function ensureAuthUsers(env: z.infer<typeof ScriptEnv>): Promise<void> {
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin;
  for (const u of AUTH_USERS) {
    const { data } = await admin.getUserById(u.id);
    if (data.user) continue;
    const { error } = await admin.createUser({
      id: u.id,
      email: u.email,
      password: u.role ? env.DEMO_ANALYST_PASSWORD : env.DEMO_USER_PASSWORD,
      email_confirm: true,
      app_metadata: u.role ? { role: u.role } : {},
    });
    if (error) throw new Error(`No se pudo crear ${u.email}: ${error.message}`);
  }
}

/**
 * Archivo de la gemela en el bucket privado. Service role, solo desde scripts. Repetirlo no cambia nada, y el botón de
 * la consola no lo borra: demo.reset() solo toca filas.
 */
export async function ensureDemoFiles(env: z.infer<typeof ScriptEnv>): Promise<void> {
  const { bytes, storage_path, mime } = await twinFile();
  const { error } = await createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from('documents').upload(storage_path, bytes, { contentType: mime, upsert: true });
  if (error) throw new Error(`No se pudo subir el documento de la gemela: ${error.message}`);
}

const SEED_DIR = new URL('../../supabase/seed/', import.meta.url);

export async function resetDemo(databaseUrl: string): Promise<void> {
  const secret = noticeSecretFromEnv(process.env);
  const sql = postgres(databaseUrl, { max: 1, prepare: false, onnotice: () => undefined });
  try {
    const files = (await readdir(SEED_DIR)).filter((f) => f.endsWith('.sql')).sort();
    for (const f of files) await sql.unsafe(await readFile(new URL(f, SEED_DIR), 'utf8'));
    await sql`select demo.load_twin_evidence(${JSON.stringify(await twinEvidence())}::text::jsonb)`;
    await sql`select demo.reset()`;
    // Los códigos de aviso salen de NOTICE_HMAC_SECRET, que la base no conoce.
    await seedWelcomeNotices(sql, secret);
  } finally {
    await sql.end();
  }
}
