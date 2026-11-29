// Escribe apps/mobile/.env.local con SOLO variables públicas. `--lan` usa la IP del Mac para el iPhone.
import { writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { z } from 'zod';
import { loadEnv } from './lib/env';

const env = loadEnv(z.object({ SUPABASE_URL: z.url(), SUPABASE_ANON_KEY: z.string().min(1), EXPO_PUBLIC_API_URL: z.url(), DEMO_MODE: z.string().optional() }));
const lan = Object.values(networkInterfaces()).flat().find((i) => i?.family === 'IPv4' && !i.internal)?.address;
const host = (url: string) => {
  if (!process.argv.includes('--lan')) return url;
  if (!lan) throw new Error('El Mac no tiene una IP de red local');
  const u = new URL(url);
  if (['127.0.0.1', 'localhost'].includes(u.hostname)) u.hostname = lan;
  return u.toString().replace(/\/$/, '');
};
const out = {
  EXPO_PUBLIC_API_URL: host(env.EXPO_PUBLIC_API_URL),
  EXPO_PUBLIC_SUPABASE_URL: host(env.SUPABASE_URL),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY,
  EXPO_PUBLIC_DEMO_MODE: env.DEMO_MODE ?? '',
};
writeFileSync('apps/mobile/.env.local', Object.entries(out).map(([k, v]) => `${k}=${v}`).join('\n') + '\n', { mode: 0o600 });
console.log(`apps/mobile/.env.local → ${out.EXPO_PUBLIC_API_URL}`);
