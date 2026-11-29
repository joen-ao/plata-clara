import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '../..');
if (existsSync(path.join(root, '.env.local'))) process.loadEnvFile(path.join(root, '.env.local'));
const env = process.env;
if (!['127.0.0.1', 'localhost'].includes(new URL(env['SUPABASE_URL'] ?? 'http://x').hostname)) throw new Error('El guion solo corre contra Supabase local');
const executablePath = env['PW_CHROMIUM'];
const pub = {
  EXPO_PUBLIC_API_URL: 'http://127.0.0.1:3200',
  EXPO_PUBLIC_SUPABASE_URL: env['SUPABASE_URL'] ?? '',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: env['SUPABASE_ANON_KEY'] ?? '',
  EXPO_PUBLIC_DEMO_MODE: 'seed',
};
export default defineConfig({
  testDir: '.',
  outputDir: path.join(root, 'test-results/script'),
  workers: 1,
  fullyParallel: false,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: { actionTimeout: 15_000, locale: 'es-CO', timezoneId: 'America/Bogota', ...(executablePath ? { launchOptions: { executablePath } } : {}) },
  webServer: [
    {
      // Sin clave: cualquier respuesta de IA tiene que salir de la caché.
      command: 'pnpm --filter @plata-clara/ops build && pnpm --filter @plata-clara/ops exec next start -H 127.0.0.1 -p 3200',
      cwd: root, url: 'http://127.0.0.1:3200/login', env: { ANTHROPIC_API_KEY: '', DEMO_MODE: 'seed' }, timeout: 240_000, reuseExistingServer: false,
    },
    {
      command: 'pnpm --filter @plata-clara/mobile exec expo export --platform web --output-dir dist-web --clear && node tests/script/serve.mjs apps/mobile/dist-web 3201',
      cwd: root, url: 'http://127.0.0.1:3201', env: { ...pub, CI: '1' }, timeout: 240_000, reuseExistingServer: false,
    },
  ],
});
