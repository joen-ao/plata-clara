import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const envFile = fileURLToPath(new URL('../../.env.local', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

// Los tests escriben datos: solo contra Supabase local.
const host = new URL(process.env['SUPABASE_URL'] ?? 'http://sin-configurar').hostname;
if (!['127.0.0.1', 'localhost'].includes(host)) throw new Error('e2e solo corre contra Supabase local');

// PW_CHROMIUM: usa un Chromium ya instalado en vez de la versión que fija Playwright.
const executablePath = process.env['PW_CHROMIUM'];
const chromium = executablePath ? { launchOptions: { executablePath } } : {};

/** 3100: con demo, servidor de desarrollo. 3101: compilado y sin DEMO_MODE. */
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: { viewport: { width: 1440, height: 900 }, locale: 'es-CO', timezoneId: 'America/Bogota', trace: 'off', ...chromium },
  projects: [
    { name: 'demo', testMatch: /(console|demo-panel)\.spec\.ts/, use: { baseURL: 'http://localhost:3100' } },
    { name: 'sin-demo', testMatch: 'no-demo.spec.ts', use: { baseURL: 'http://localhost:3101' } },
  ],
  webServer: [
    { command: 'pnpm exec next dev -p 3100', url: 'http://localhost:3100/login', env: { DEMO_MODE: 'seed' }, timeout: 120_000, reuseExistingServer: false },
    { command: 'pnpm exec next build && pnpm exec next start -p 3101', url: 'http://localhost:3101/login', env: { DEMO_MODE: '' }, timeout: 180_000, reuseExistingServer: false },
  ],
});
