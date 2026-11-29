import { expect, test } from '@playwright/test';
import { loginAsAnalyst, TWIN_CASE } from './helpers';

test('sin DEMO_MODE no hay panel, interruptor ROS ni código a la vista', async ({ page }) => {
  await loginAsAnalyst(page);
  await expect(page.getByRole('link', { name: 'Demo' })).toHaveCount(0);
  await expect(page.getByText('Demo: todos los datos son ficticios.')).toHaveCount(0);

  const demo = await page.goto('/demo');
  expect(demo?.status()).toBe(404);
  await expect(page.getByRole('switch')).toHaveCount(0);
  await expect(page.getByText('ROS')).toHaveCount(0);

  for (const path of ['/api/demo/status', `/api/console/demo/ros?case_id=${TWIN_CASE}`]) {
    expect((await page.request.get(path, { headers: { 'x-demo-key': process.env['DEMO_KEY'] ?? '' } })).status(), path).toBe(404);
  }
  expect((await page.request.post('/api/demo/events', { data: { type: 'reset' }, headers: { 'x-demo-key': process.env['DEMO_KEY'] ?? '' } })).status()).toBe(404);
  expect((await page.request.post('/api/console/demo/ros', { data: { case_id: TWIN_CASE, filed: true } })).status()).toBe(404);

  await page.goto(`/casos/${TWIN_CASE}`);
  await expect(page.getByRole('switch')).toHaveCount(0);
  await page.getByRole('button', { name: 'Aprobar' }).click();
  await expect(page.getByRole('dialog').getByText('Este panel solo lo muestra en modo demo', { exact: false })).toBeVisible();
  await expect(page.getByTestId('device-code')).toHaveCount(0);
});
