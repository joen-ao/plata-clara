import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { addLooseContact, removeRichCaseFile, resubmitTwin, seedRichCase } from './fixture';
import { ANALYST, login, loginAsAnalyst, shot, TWIN_CASE, TWIN_SHA256 } from './helpers';

test.describe.configure({ mode: 'serial' });
test.afterAll(async () => {
  await removeRichCaseFile();
});

test('sin sesión: páginas a /login y API 401', async ({ page, request }) => {
  await page.goto('/casos');
  await expect(page).toHaveURL(/\/login$/);
  await shot(page, 'login');
  for (const path of ['/api/console/cases', `/api/console/cases/${TWIN_CASE}`, '/api/console/expedientes', `/api/console/demo/ros?case_id=${TWIN_CASE}`]) {
    expect((await request.get(path)).status(), path).toBe(401);
  }
  expect((await request.get('/api/demo/status')).status()).toBe(401);
  expect((await request.get('/api/demo/status', { headers: { 'x-demo-key': 'clave-equivocada' } })).status()).toBe(403);
});

test('una cookie inventada no da acceso', async ({ page, context, baseURL }) => {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const claims = { sub: 'x', exp: Math.floor(Date.now() / 1000) + 3600, app_metadata: { role: 'analyst' } };
  const jwt = `${b64({ alg: 'none', typ: 'JWT' })}.${b64(claims)}.${b64({})}`;
  const session = { access_token: jwt, refresh_token: 'x', expires_at: claims.exp, expires_in: 3600, token_type: 'bearer', user: { id: 'x', app_metadata: { role: 'analyst' } } };
  await context.addCookies([{ name: 'pc-console', value: `base64-${b64(session)}`, url: baseURL ?? '' }]);
  await page.goto('/casos');
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get('/api/console/cases')).status()).toBe(401);
});

test('credenciales malas y cuenta de usuaria no entran', async ({ page }) => {
  await login(page, ANALYST, 'no-es-la-clave');
  await expect(page.getByText('Correo o contraseña incorrectos.')).toBeVisible();
  await login(page, 'yorgelis.demo@plataclara.test', process.env['DEMO_USER_PASSWORD'] ?? '');
  await expect(page.getByText('Esta cuenta no tiene acceso a la consola.')).toBeVisible();
  await page.goto('/casos');
  await expect(page).toHaveURL(/\/login$/);
});

test('login → bandeja → caso → aprobar con el código del panel → cerrado', async ({ page, context }) => {
  await loginAsAnalyst(page);
  for (const c of await context.cookies()) if (c.name.startsWith('pc-console')) expect(c.httpOnly).toBe(true);
  await expect(page.getByRole('row')).toHaveCount(5); // cabecera + 4 casos
  await shot(page, 'bandeja');

  await page.getByRole('link', { name: 'relleno-familiar' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('US$100,00');
  // Abrir pasa el hold de "Recibido" a "En revisión" y queda en la auditoría.
  await expect(page.getByTestId('hold-status')).toHaveText('En revisión');
  await expect(page.getByText('Abrió el caso')).toBeVisible();
  await expect(page.getByText('Resumen no disponible', { exact: false })).toBeVisible();
  await shot(page, 'caso');

  await page.getByRole('button', { name: 'Aprobar' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Dispositivo del analista (simulado)')).toBeVisible();
  const code = dialog.getByTestId('device-code');
  await expect(code).toHaveText(/^\d{6}$/);
  const value = (await code.textContent()) ?? '';

  const wrong = value === '000000' ? '111111' : '000000';
  await dialog.getByLabel('Código de aprobación').fill(wrong);
  await dialog.getByRole('button', { name: 'Aprobar' }).click();
  await expect(dialog.getByText('Código inválido.')).toBeVisible();

  await code.click();
  await expect(dialog.getByLabel('Código de aprobación')).toHaveValue(value);
  await shot(page, 'aprobar');
  await dialog.getByRole('button', { name: 'Aprobar' }).click();
  await expect(page.getByTestId('case-status')).toHaveText('Cerrado · Aprobado');
  await expect(page.getByTestId('hold-status')).toHaveText('Liberado');
  await expect(page.getByText('Aviso enviado')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aprobar' })).toHaveCount(0);
  await shot(page, 'cerrado');

  // Reutilizar el código sobre un caso cerrado.
  const reused = await page.request.post(page.url().replace('/casos/', '/api/console/cases/') + '/decision', { data: { decision: 'approved', approval_code: value } });
  expect(reused.status()).toBe(409);

  await page.getByRole('link', { name: 'Casos' }).first().click();
  await expect(page.getByRole('link', { name: 'relleno-familiar' })).toHaveCount(0);
});

test('pedir más solo ofrece la lista fija y la bandeja lo refleja', async ({ page }) => {
  await loginAsAnalyst(page);
  await page.getByRole('link', { name: 'relleno-salario' }).click();
  await page.getByRole('button', { name: 'Pedir más' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('radio')).toHaveCount(2);
  await expect(dialog.getByRole('textbox')).toHaveCount(1); // solo el código: no hay texto libre
  await dialog.getByLabel(/Contrato vigente/).check();
  await dialog.getByTestId('device-code').click();
  await shot(page, 'pedir-mas');
  await dialog.getByRole('button', { name: 'Pedir documento' }).click();
  await expect(page.getByTestId('case-status')).toHaveText('Esperando a la usuaria');
  await expect(page.getByText('Pendiente de la usuaria: Contrato vigente')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Escalar' })).toBeDisabled();
});

test('escalar saca el caso de la bandeja sin cambiar lo que ve la usuaria', async ({ page }) => {
  await loginAsAnalyst(page);
  await page.getByRole('link', { name: 'relleno-venta' }).click();
  await expect(page.getByTestId('hold-status')).toHaveText('En revisión');
  await page.getByRole('button', { name: 'Escalar' }).click();
  await page.getByRole('dialog').getByTestId('device-code').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Escalar' }).click();
  await expect(page.getByTestId('case-status')).toHaveText('Escalado');
  await expect(page.getByTestId('hold-status')).toHaveText('En revisión');
  await page.goto('/casos');
  await expect(page.getByRole('link', { name: 'relleno-venta' })).toHaveCount(0);
  await page.goto('/casos?estado=escalated');
  await expect(page.getByRole('link', { name: 'relleno-venta' })).toBeVisible();
});

test('con la página abierta, un reenvío pasa a revisión; un fallo al abrir se avisa y se reintenta', async ({ page }) => {
  await loginAsAnalyst(page);
  await page.goto(`/casos/${TWIN_CASE}`);
  await expect(page.getByTestId('hold-status')).toHaveText('En revisión');
  // El caso de la gemela llega armado desde el seed, con su archivo real.
  await expect(page.getByText('Generado por IA — no es una decisión')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Factura', exact: true })).toBeVisible();
  const seeded = await page.request.get((await page.getByRole('link', { name: 'Abrir archivo' }).getAttribute('href')) ?? '');
  expect([seeded.status(), createHash('sha256').update(await seeded.body()).digest('hex')]).toEqual([200, TWIN_SHA256]);
  await page.getByRole('button', { name: 'Pedir más' }).click();
  await page.getByRole('dialog').getByTestId('device-code').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pedir documento' }).click();
  await expect(page.getByTestId('case-status')).toHaveText('Esperando a la usuaria');

  await page.route('**/open', (r) => r.abort());
  await resubmitTwin();
  await expect(page.getByTestId('hold-status')).toHaveText('Recibido');
  await expect(page.getByText('No se pudo marcar el caso como abierto')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Escalar' })).toBeDisabled();
  for (const path of ['approval-code', 'decision']) {
    const r = await page.request.post(`/api/console/cases/${TWIN_CASE}/${path}`, { data: path === 'decision' ? { decision: 'escalated', approval_code: '123456' } : { action: 'escalated' } });
    expect(r.status(), path).toBe(409);
  }
  await page.unroute('**/open');
  await expect(page.getByTestId('hold-status')).toHaveText('En revisión');
  await expect(page.getByText('No se pudo marcar el caso como abierto')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Escalar' })).toBeEnabled();
});

test('caso armado: discrepancias primero, documento firmado, resumen etiquetado', async ({ page }) => {
  await seedRichCase();
  await loginAsAnalyst(page);
  const html = await (await page.goto(`/casos/${TWIN_CASE}`))?.text();
  expect(html).not.toMatch(/object\/sign|token=|storage_path/);
  await expect(page.getByText('Generado por IA — no es una decisión')).toBeVisible();
  await expect(page.getByText('La usuaria la vio y envió igual')).toBeVisible();
  await expect(page.getByText('US$405,00')).toBeVisible();
  await expect(page.getByText('Contiene texto que parece dar instrucciones')).toBeVisible();
  const href = await page.getByRole('link', { name: 'Abrir archivo' }).first().getAttribute('href');
  const file = await page.request.get(href ?? '');
  expect([file.status(), file.headers()['content-type']]).toEqual([200, 'application/pdf']);
  // La firma nace en el clic y dura 60 s.
  const token = new URL(file.url()).searchParams.get('token')?.split('.')[1] ?? '';
  const { iat, exp } = JSON.parse(Buffer.from(token, 'base64url').toString()) as { iat: number; exp: number };
  expect([exp - iat, Math.abs(iat - Date.now() / 1000) < 10]).toEqual([60, true]);
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.getByText('Vista previa').first().click();
  await expect(page.locator('iframe').first()).toHaveAttribute('src', /object\/sign\/documents\/.+token=/);
  await shot(page, 'caso-armado');
  await page.setViewportSize({ width: 1024, height: 768 });
  await shot(page, 'caso-armado-1024');
});

test('expedientes: pedir corrección y aceptar los decide una persona', async ({ page }) => {
  await loginAsAnalyst(page);
  await page.getByRole('link', { name: 'Expedientes' }).click();
  await page.getByRole('button', { name: /Luis Rivas/ }).click();
  await expect(page.getByText('Mi hermano me manda desde Chile')).toBeVisible();
  await shot(page, 'expedientes');
  await page.getByRole('button', { name: 'Pedir corrección' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pedir corrección' }).click();
  await expect(page.getByRole('button', { name: /Luis Rivas/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Aceptar expediente' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Aceptar expediente' }).click();
  await expect(page.getByText('No hay expedientes por revisar.')).toBeVisible();
  // Un contacto agregado después a esa fuente ya aceptada también espera a una persona.
  await addLooseContact('Carla Méndez', null);
  await addLooseContact('Nora Paz', 'Brightline Studio LLC');
  await expect(page.getByText(/Agregado desde un pago · Sin fuente/)).toBeVisible();
  await expect(page.getByText(/Agregado desde un pago · Fuente: Brightline Studio LLC/)).toBeVisible();
  await shot(page, 'contactos');
  await page.getByRole('button', { name: 'Aceptar contacto: Carla Méndez' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Aceptar contacto' }).click();
  await expect(page.getByText('Carla Méndez')).toHaveCount(0);
  await expect(page.getByText('Nora Paz')).toBeVisible(); // aceptar uno no acepta al otro
  await page.getByRole('button', { name: 'Aceptar contacto: Nora Paz' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Aceptar contacto' }).click();
  await expect(page.getByText('Contactos por revisar')).toHaveCount(0);
  await page.getByRole('link', { name: 'Aceptados' }).click();
  await expect(page.getByRole('button', { name: /Brightline Studio LLC/ })).toBeVisible();
  await expect(page.getByText('Activo', { exact: true })).toHaveCount(2);
});

test('panel de demo con interruptor ROS', async ({ page }) => {
  await loginAsAnalyst(page);
  await page.goto(`/casos/${TWIN_CASE}`);
  await expect(page.getByText('Abrió el caso').first()).toBeVisible();
  const detail = async () => {
    const body = await (await page.request.get(`/api/console/cases/${TWIN_CASE}`)).text();
    // Solo se ignora el reloj.
    return body.replace(/"elapsed_minutes":\d+/, '');
  };
  const before = await detail();

  await page.getByRole('link', { name: 'Demo' }).click();
  const ros = page.getByRole('switch', { name: 'Caso con ROS' });
  await expect(ros).toHaveAttribute('aria-checked', 'false');
  await ros.click();
  await expect(ros).toHaveAttribute('aria-checked', 'true');
  await page.waitForTimeout(300); // fin de la transición
  await shot(page, 'demo');
  expect(await detail()).toBe(before); // ni siquiera el detalle de la consola cambia
  await page.reload();
  await expect(ros).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('button', { name: 'Reiniciar demo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reiniciar demo' }).click();
  await expect(page.getByText('Demo reiniciada.')).toBeVisible();
  await expect(ros).toHaveAttribute('aria-checked', 'false');
});

test('salir cierra la sesión', async ({ page }) => {
  await loginAsAnalyst(page);
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/casos');
  await expect(page).toHaveURL(/\/login$/);
});
