import { expect, test } from '@playwright/test';
import { loginAsAnalyst } from './helpers';

test('panel de demo: reset, pago de Carla y SMS falso', async ({ page }) => {
  await loginAsAnalyst(page);
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Reiniciar demo' }).first().click();
  const confirm = page.getByRole('dialog').getByRole('button', { name: /reiniciar/i });
  await confirm.click();
  await expect(page.getByText('Demo reiniciada.')).toBeVisible();

  await page.getByRole('button', { name: 'Pago de Carla (pagador inesperado)' }).click();
  await expect(page.getByText('Listo.')).toBeVisible();

  await page.getByRole('button', { name: 'SMS: llave bloqueada' }).click();
  await expect(page.getByText(/su llave Bre-B sera bloqueada hoy/)).toBeVisible();

  await page.getByRole('button', { name: 'SMS: código de otra usuaria' }).click();
  await expect(page.getByText(/Codigo [A-Z]{3,8}-\d{2}\. Confirme/)).toBeVisible();
  await page.screenshot({ path: process.env['PW_SHOT'] ?? 'test-results/demo-panel.png', fullPage: true });
});
