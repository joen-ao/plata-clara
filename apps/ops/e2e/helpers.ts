import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

export const ANALYST = 'analista.demo@plataclara.test';
export const TWIN_CASE = '15000000-0000-4000-8000-000000000002';

const manifest = JSON.parse(readFileSync(new URL('../../../synthetic/manifest.json', import.meta.url), 'utf8')) as { files: { path: string; sha256: string }[] };
export const TWIN_SHA256 = manifest.files.find((f) => f.path === 'invoices/factura-nov-ok.pdf')?.sha256;

export async function login(page: Page, email = ANALYST, password = process.env['DEMO_ANALYST_PASSWORD'] ?? '') {
  await page.goto('/login');
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

export async function loginAsAnalyst(page: Page) {
  await login(page);
  await expect(page.getByRole('heading', { name: 'Casos', level: 1 })).toBeVisible();
}

const dir = process.env['OPS_SCREENSHOT_DIR'];
export const shot = async (page: Page, name: string) => {
  if (dir) await page.screenshot({ path: `${dir}/ops-${name}.png` });
};
