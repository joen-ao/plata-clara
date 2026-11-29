import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { admin, DEMO_IDS, reset } from '../db/helpers';

const APP = 'http://127.0.0.1:3201';
const OPS = 'http://127.0.0.1:3200';
const file = (p: string) => path.resolve(import.meta.dirname, '../../synthetic', p);
const pw = process.env['DEMO_USER_PASSWORD'] ?? '';
const shots = process.env['PW_SHOTS'];
const shot = async (p: Page, n: string) => { if (shots) await p.screenshot({ path: `${shots}/guion-${n}.png`, fullPage: true }); };

async function phone(browser: Browser, email: string) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const external: string[] = [];
  page.on('request', (r) => { if (!/^(?:blob:|data:|https?:\/\/(?:127\.0\.0\.1|localhost))/.test(r.url())) external.push(r.url()); });
  await page.goto(APP);
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Clave').fill(pw);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('Hola, Yorgelis')).toBeVisible();
  return { page, external };
}
const btn = (p: Page, name: string | RegExp) => p.getByRole('button', { name }).filter({ visible: true }).first();
const tab = (p: Page, name: string) => p.getByRole('tab', { name }).or(p.getByRole('link', { name, exact: true })).filter({ visible: true }).first().click();
async function choose(p: Page, f: string) {
  const picker = p.waitForEvent('filechooser');
  await btn(p, 'Elegir un archivo').click();
  await (await picker).setFiles(file(f));
}

test.beforeAll(reset);

test('guion completo: app, consola y base reales, sin red a Anthropic', async ({ browser }) => {
  const { page: y, external } = await phone(browser, 'yorgelis.demo@plataclara.test');
  const ops = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await ops.goto(`${OPS}/login`);
  await ops.getByLabel('Correo').fill('analista.demo@plataclara.test');
  await ops.getByLabel('Contraseña').fill(process.env['DEMO_ANALYST_PASSWORD'] ?? '');
  await ops.getByRole('button', { name: 'Entrar' }).click();
  await expect(ops.getByRole('heading', { name: 'Casos', level: 1 })).toBeVisible();

  await test.step('0:15 contrato', async () => {
    await tab(y, 'Expediente');
    await btn(y, 'Agregar fuente').click();
    await btn(y, /Cliente o freelance/).click();
    await choose(y, 'contracts/brightline-yorgelis.pdf');
    await expect(y.getByLabel('Quién te paga')).toHaveValue('Brightline Studio LLC');
    await shot(y, '01-contrato');
    await btn(y, 'Confirmar y guardar').click();
    await expect(y.getByText('Listo. Brightline Studio LLC quedó como contacto de confianza.')).toBeVisible();
  });
  await test.step('0:30 declaración del hermano', async () => {
    await y.goto(`${APP}/expediente/nuevo`);
    await btn(y, /^Familiar/).click();
    await y.getByLabel('Lo que nos cuentas').fill('mi hermano Luis me manda cien dólares cada mes desde Chile para el arriendo');
    await btn(y, /Continuar|Seguir|Ordenar|Listo/).click();
    await expect(y.getByLabel('Quién te envía la plata')).toHaveValue('Luis');
    await shot(y, '02-hermano');
    await btn(y, 'Confirmar y guardar').click();
    await expect(y.getByText('Listo. Luis quedó como contacto de confianza.')).toBeVisible();
  });
  await test.step('0:45 pagador inesperado', async () => {
    await y.goto(APP);
    await ops.goto(`${OPS}/demo`);
    await ops.getByRole('button', { name: 'Pago de Carla (pagador inesperado)' }).click();
    await expect(y.getByText(/Carla Méndez/).filter({ visible: true }).first()).toBeVisible();
    await btn(y, 'Revisar este pago').click();
    await btn(y, /Agregar como contacto de confianza/).click();
    await y.getByRole('radio', { name: /Brightline/ }).click();
    await btn(y, /Agregar como contacto de confianza/).click();
    await expect(y.getByText('Agregamos a Carla Méndez. Belo lo revisará.')).toBeVisible();
    await shot(y, '03-carla');
  });
  await test.step('1:05 destrabe', async () => {
    await y.goto(APP);
    await btn(y, 'Ver qué falta').click();
    await expect(y.getByText('Factura de noviembre de 2026 a Brightline Studio LLC')).toBeVisible();
    await btn(y, 'Subir documento').click();
    await choose(y, 'invoices/factura-nov-mal.pdf');
    await expect(y.getByText(/US\$405,00.*no coincide.*US\$450,00/)).toBeVisible();
    await shot(y, '04-no-cuadra');
    await btn(y, 'Subir otro').click();
    await choose(y, 'invoices/factura-nov-ok.pdf');
    await expect(y.getByText('Todo cuadra. Ya puedes enviarlo.')).toBeVisible();
    await btn(y, 'Enviar a Belo').click();
    await expect(y.getByText('Listo, lo recibimos. Una persona de Belo lo va a revisar.')).toBeVisible();
    await y.goto(`${APP}/retencion/${DEMO_IDS.hold(1)}`);
    await expect(y.getByText('Reloj del caso')).toBeVisible();
  });
  await test.step('1:30 la consola aprueba y el celular se entera', async () => {
    await ops.goto(`${OPS}/casos`);
    const [row] = await admin`select id from public.cases where hold_id = ${DEMO_IDS.hold(1)}`;
    await expect(ops.locator(`a[href*="${row?.['id']}"]`).first()).toBeVisible();
    await ops.goto(`${OPS}/casos/${row?.['id']}`);
    await expect(ops.getByText('Generado por IA — no es una decisión')).toBeVisible();
    await shot(ops, '05-consola');
    await ops.getByRole('button', { name: 'Aprobar' }).click();
    await ops.getByRole('button', { name: /Usar este código/ }).click();
    await ops.getByRole('dialog').getByRole('button', { name: 'Aprobar' }).click();
    const t = Date.now();
    await expect(y.getByText(/Tu plata está libre · 3 h 1\d min/).first()).toBeVisible();
    test.info().annotations.push({ type: 'liberación visible', description: `${Date.now() - t} ms` });
    await shot(y, '06-libre');
  });
  await test.step('2:05 estafa', async () => {
    await y.goto(`${APP}/avisos/verificar`);
    await y.getByLabel('Mensaje que recibiste').fill('BELO: su llave Bre-B sera bloqueada hoy. Ingrese a http://belo-verifica.test y confirme su codigo');
    await btn(y, 'Verificar').click();
    await expect(y.getByText('No es de Belo. No respondas, no abras enlaces y no compartas códigos.')).toBeVisible();
    for (const s of ['Trae un enlace.', 'Te apura', 'Te pide un código', 'Amenaza con bloquear']) await expect(y.getByText(s)).toBeVisible();
    await shot(y, '07-estafa');
    const [n] = await admin`select rendered_sms, code from public.notifications where user_id = ${DEMO_IDS.yorgelis} and message_id = 'MSG_CASE_RELEASED'`;
    await y.goto(`${APP}/avisos`);
    await expect(y.getByText(`Código de verificación: ${n?.['code']}`)).toBeVisible();
    await y.goto(`${APP}/avisos/verificar`);
    await y.getByLabel('Mensaje que recibiste').fill(String(n?.['rendered_sms']));
    await btn(y, 'Verificar').click();
    await expect(y.getByText(/Sí, este aviso es de Belo\. Lo enviamos el/)).toBeVisible();
    await shot(y, '08-genuino');
  });
  await test.step('2:35 usar la plata', async () => {
    await y.goto(APP);
    await btn(y, 'Sí, apartar').click();
    await expect(y.getByText('Listo, apartaste US$45,00 en tu Alcancía.')).toBeVisible();
    await y.goto(`${APP}/enviar`);
    await y.getByLabel('¿Cuánto envías en dólares?').fill('100');
    await btn(y, 'Ver cotización').click();
    await expect(y.getByText(/Envías US\$100,00\. Carmen recibe aprox\./)).toBeVisible();
    await btn(y, 'Confirmar envío').click();
    await y.waitForTimeout(800);
    await btn(y, 'Toca otra vez para enviar').click();
    await expect(y.getByText('Enviado. Carmen recibirá la plata.')).toBeVisible();
    await btn(y, 'Compartir con mi familia').click();
    await expect(y.getByText('Tu plata va en camino').filter({ visible: true }).first()).toBeVisible();
    await shot(y, '09-tarjeta');
  });

  const [money] = await admin`select balance_available::float8 as a, balance_held::float8 as h from public.accounts where user_id = ${DEMO_IDS.yorgelis} and currency = 'USD'`;
  expect(money).toEqual({ a: 487.3, h: 0 }); // 62,30 + 120 + 450 − 45 − 100
  const ai = await admin`select action, origin, cache_hit from public.audit_log where actor_type = 'ai'`;
  expect(ai.length).toBeGreaterThan(0);
  expect(ai.filter((r) => r['cache_hit'] !== true)).toEqual([]);
  console.log('IA:', JSON.stringify(ai.map((r) => `${r['action']}:${r['origin']}`)));
  expect(external).toEqual([]);
});

test('ROS y escalado: la pantalla de la gemela no cambia ni un píxel', async ({ browser }) => {
  const { page } = await phone(browser, 'gemela.demo@plataclara.test');
  // Reloj quieto: lo único que puede cambiar es lo que el servidor diga.
  await page.clock.setFixedTime(new Date());
  const screens = ['/', `/retencion/${DEMO_IDS.hold(2)}`, '/avisos', '/mi-plata', '/expediente'];
  const capture = async () => {
    const out: Buffer[] = [];
    for (const s of screens) {
      await page.goto(APP + s);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(700);
      out.push(await page.screenshot({ fullPage: true, animations: 'disabled' }));
    }
    return out;
  };
  const before = await capture();
  // Control: sin cambios, dos capturas seguidas son iguales.
  const again = await capture();
  for (const [i, s] of screens.entries()) expect(again[i]?.equals(before[i] ?? Buffer.alloc(0)), `control ${s}`).toBe(true);
  await admin`update public.cases set status = 'escalated', decision = 'escalated' where id = ${DEMO_IDS.case(2)}`;
  await admin`update compliance.ros_status set status = 'filed' where case_id = ${DEMO_IDS.case(2)}`;
  await admin`insert into compliance.risk_flags (user_id, flag_code, score) values (${DEMO_IDS.gemela}, 'DEMO_A', 90), (${DEMO_IDS.gemela}, 'DEMO_B', 80)`;
  const after = await capture();
  for (const [i, s] of screens.entries()) expect(after[i]?.equals(before[i] ?? Buffer.alloc(0)), s).toBe(true);
  // Contraprueba: un cambio visible real sí altera la captura.
  await admin`update public.holds set status = 'more_info', missing_item = '{"doc_id":"DOC_CONTRACT","fields":{"payer_name":"Brightline Studio LLC"}}', more_info_at = now() where id = ${DEMO_IDS.hold(2)}`;
  expect((await capture())[1]?.equals(before[1] ?? Buffer.alloc(0))).toBe(false);
});
