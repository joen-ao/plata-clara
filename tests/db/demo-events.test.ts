import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { admin, closeAll, DEMO_IDS, env, reset, roles } from './helpers';

const { yorgelis, gemela } = DEMO_IDS;
const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const c = roles.pc_console;
const usd = async (u: string) => (await admin`select balance_available::float8 as a, balance_held::float8 as h from public.accounts where user_id = ${u} and currency = 'USD'`)[0];
beforeEach(reset);
afterAll(closeAll);

describe('eventos de demo', () => {
  it('pago de Carla: disponible, sin retención ni caso', async () => {
    await c`select demo.incoming_payment(${yorgelis}, 'carla_unexpected')`;
    expect(await usd(yorgelis)).toEqual({ a: 182.3, h: 450 });
    expect(await admin`select id from public.holds where user_id = ${yorgelis}`).toHaveLength(1);
  });
  it('retener: solo si no hay una en curso', async () => {
    expect((await c`select demo.hold_payment(${yorgelis}) as id`)[0]?.['id']).toBeNull();
    await admin`update public.holds set status = 'rejected' where user_id = ${yorgelis}`;
    expect((await c`select demo.hold_payment(${yorgelis}) as id`)[0]?.['id']).not.toBeNull();
    expect(await usd(yorgelis)).toMatchObject({ h: 900 });
  });
  it('escenario desconocido no hace nada', async () => {
    expect((await c`select demo.incoming_payment(${yorgelis}, 'otro') as id`)[0]?.['id']).toBeNull();
    expect(await usd(yorgelis)).toEqual({ a: 62.3, h: 450 });
  });
  it('los SMS son de cada usuaria y se borran con el reset', async () => {
    const inbox = async (u: string) => ((await c`select demo.sms_inbox(${u}) as r`)[0]?.['r'] as unknown[]).length;
    await c`select demo.log_event('fake_sms', 't', ${c.json({ scenario: 'llave_bloqueada', user_id: yorgelis })})`;
    expect([await inbox(yorgelis), await inbox(gemela)]).toEqual([1, 0]);
    await reset();
    expect(await inbox(yorgelis)).toBe(0);
  });
  it('solo la consola los dispara', async () => {
    for (const r of [roles.pc_belo_mock, roles.pc_user_agent, roles.pc_compliance]) {
      await expect(r`select demo.incoming_payment(${yorgelis}, 'carla_unexpected')`).rejects.toMatchObject({ code: '42501' });
    }
  });
});

describe('la gemela: factura y resumen reales', () => {
  const manifest = async () => {
    const m = JSON.parse(await readFile(new URL('../../synthetic/manifest.json', import.meta.url), 'utf8')) as { files: { path: string; sha256: string }[] };
    return m.files.find((f) => f.path === 'invoices/factura-nov-ok.pdf')?.sha256;
  };
  const check = async () => {
    const sha256 = await manifest();
    const docs = await admin`select * from public.documents where user_id = ${gemela}`;
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatchObject({
      sha256, mime: 'application/pdf', kind: 'invoice', extraction_status: 'done', injection_suspected: false, linked_hold_id: DEMO_IDS.hold(2),
      storage_path: `${gemela}/${sha256}.pdf`, model: 'claude-opus-5-5', prompt_version: 'extract-v1',
      extraction: { doc_kind: 'invoice', payer_name: 'Brightline Studio LLC', amount: 450, currency: 'USD', period_label: '2026-11' },
    });
    // La lectura es la grabada, no la escrita a mano (que además marca payer_name).
    expect(docs[0]?.['extraction']).not.toHaveProperty('field_confidence.payer_name');
    const [k] = await admin`select * from public.cases where id = ${DEMO_IDS.case(2)}`;
    expect(k).toMatchObject({
      status: 'open', declaration_ref: null, discrepancies: [],
      matches: [
        { field: 'AMOUNT', doc_value: 450, movement_value: 450 },
        { field: 'NAME', doc_value: 'Brightline Studio LLC', movement_value: 'Brightline Studio LLC' },
      ],
      ai_summary: { noted_injection: false, summary: expect.stringContaining('US$450') as string },
    });
    const ev = await admin`select event_type, payload, model, cache_hit from public.case_events where case_id = ${DEMO_IDS.case(2)} order by id`;
    expect(ev.map((e) => e['event_type'])).toEqual(['user_submitted', 'doc_uploaded', 'coherence_checked', 'ai_summary']);
    expect(ev[2]?.['payload']).toMatchObject({ extraction_origin: 'recorded', documents: [{ result: 'ok' }] });
    expect(ev[3]).toMatchObject({ payload: { origin: 'recorded', outcome: 'ok' }, model: 'claude-opus-5-5', cache_hit: true });
    const file = await service.storage.from('documents').download(String(docs[0]?.['storage_path']));
    expect(createHash('sha256').update(new Uint8Array(await (file.data as Blob).arrayBuffer())).digest('hex')).toBe(sha256);
    // Yorgelis empieza sin nada; la gemela, sin expediente.
    for (const t of ['documents', 'income_sources', 'trusted_contacts']) expect(await admin`select 1 from ${admin(t)} where user_id = ${yorgelis}`, t).toHaveLength(0);
    for (const t of ['income_sources', 'trusted_contacts']) expect(await admin`select 1 from ${admin(t)} where user_id = ${gemela}`, t).toHaveLength(0);
  };
  it('tras demo:reset, dos veces', async () => {
    await check();
    await reset();
    await check();
  });
  it('tras el botón de la consola, que no ve archivos ni secretos', async () => {
    await admin`delete from public.documents where user_id = ${gemela}`;
    await c`select demo.reset()`;
    await check();
  });
  it('el resumen es exactamente el grabado para ese caso', async () => {
    const dir = new URL('../../packages/ai/cache/case_summary/', import.meta.url);
    const [k] = await admin`select ai_summary from public.cases where id = ${DEMO_IDS.case(2)}`;
    const entries = await Promise.all((await readdir(dir)).map(async (f) => JSON.parse(await readFile(new URL(f, dir), 'utf8')) as { origin: string; output: unknown }));
    expect(entries.filter((e) => e.origin === 'recorded').map((e) => e.output)).toContainEqual(k?.['ai_summary']);
  });
  it('solo el administrador carga la evidencia', async () => {
    for (const r of Object.values(roles)) {
      await expect(r`select demo.load_twin_evidence('{}')`).rejects.toMatchObject({ code: '42501' });
      await expect(r`select * from demo.twin_evidence`).rejects.toMatchObject({ code: '42501' });
    }
  });
});
