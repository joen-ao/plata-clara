import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { admin, asJwt, closeAll, DEMO_IDS, env, reset, roles } from './helpers';

const { yorgelis, gemela, analista } = DEMO_IDS;
const denied = { code: '42501' };
const broken = { code: '23514' };
// Conexiones propias: la doble confirmación tiene que correr de verdad en paralelo.
const pool = postgres(env.DATABASE_URL, { max: 8, prepare: false, onnotice: () => undefined });
type Json = Record<string, unknown>;
const call = (sub: string, q: string, params: (string | boolean | null)[] = []) =>
  pool.begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub, role: 'authenticated' })}, true)`;
    await tx.unsafe('set local role authenticated');
    const [row] = await tx.unsafe(q, params);
    return (row?.['r'] ?? null) as Json | null;
  });
const suggestion = (u = gemela) => call(u, 'select public.pending_save_suggestion() as r');
const save = (id: unknown, accept = true, confirmed: boolean | null = true, u = gemela) =>
  call(u, 'select public.apply_savings($1::text::uuid, $2::boolean, $3::boolean) as r', [String(id), accept, confirmed]);
const confirm = (id: string, confirmed: boolean | null = true, u = gemela) =>
  call(u, 'select public.apply_remittance($1::text::uuid, $2::boolean) as r', [id, confirmed]);
const preview = async (amount = 40, u = gemela, id = randomUUID(), ttl = 60) => {
  const [r] = await roles.pc_console`select public.create_remittance_preview(${u}, ${id}, ${amount}, 250, 1.5, null, null,
    now() + make_interval(secs => ${ttl})) as r`;
  return { id, res: r?.['r'] as Json };
};
const state = async (u = gemela) => {
  const [r] = await admin`select
    (select balance_available::float from public.accounts where user_id = ${u} and currency = 'USD') as available,
    (select balance_held::float from public.accounts where user_id = ${u} and currency = 'USD') as held,
    (select balance::float from public.savings_goals where user_id = ${u}) as savings,
    (select count(*)::int from public.movements where user_id = ${u} and direction = 'out') as outs,
    (select count(*)::int from public.transfers where user_id = ${u} and status = 'completed') as done`;
  return r as unknown as { available: number; held: number; savings: number; outs: number; done: number };
};
/** Libera el pago de la gemela por el camino real: código del analista y decisión. */
const release = async () => {
  await roles.pc_console`select public.issue_approval_code(${DEMO_IDS.case(2)}, ${analista}, 'approved', '246810')`;
  const [r] = await roles.pc_belo_mock`select public.decide_case(${DEMO_IDS.case(2)}, ${analista}, 'approved', '246810', null) as r`;
  expect(r?.['r']).toMatchObject({ ok: true });
};
const START = { available: 62.3, held: 450, savings: 0, outs: 0, done: 0 };
const FREE = { available: 512.3, held: 0, savings: 0, outs: 0, done: 0 };

beforeEach(reset);
afterAll(async () => { await pool.end(); await closeAll(); });

describe('sugerencia de ahorro', () => {
  it('no aparece mientras el pago no esté liberado', async () => {
    expect(await suggestion()).toBeNull();
    expect(await admin`select 1 from public.save_suggestions`).toHaveLength(0);
  });
  it('al liberar: 10 % (US$45), una sola fila aunque se pida muchas veces, y holds no se toca', async () => {
    await release();
    const before = await admin`select *, xmin::text, xmax::text from public.holds order by id`;
    const all = await Promise.all(Array.from({ length: 6 }, () => suggestion()));
    expect(all[0]).toMatchObject({ percent: 10, amount: 45, currency: 'USD', movement_id: DEMO_IDS.movement(2) });
    expect(new Set(all.map((s) => s?.['id'])).size).toBe(1);
    await save(all[0]?.['id']);
    expect(await admin`select *, xmin::text, xmax::text from public.holds order by id`).toEqual(before);
    expect(await suggestion(yorgelis)).toBeNull();
  });
  it('redondea 333,33 → 33,33', async () => {
    await admin`update public.movements set amount = 333.33 where id = ${DEMO_IDS.movement(2)}`;
    await release();
    expect(await suggestion()).toMatchObject({ amount: 33.33 });
  });
});

describe('apartar ahorro', () => {
  it('aceptado: disponible −45, Alcancía +45, transfer aprobado y movimiento de salida', async () => {
    await release();
    const s = await suggestion();
    expect(await save(s?.['id'])).toMatchObject({ ok: true, accepted: true, savings_balance: 45, replay: false });
    expect(await state()).toEqual({ available: 467.3, held: 0, savings: 45, outs: 1, done: 1 });
    const [t] = await admin`select * from public.transfers where user_id = ${gemela}`;
    expect(t).toMatchObject({ kind: 'to_savings', status: 'completed', simulated: true, source_movement_id: DEMO_IDS.movement(2) });
    expect(t?.['user_approved_at']).toBeInstanceOf(Date);
    expect(await suggestion()).toBeNull();
  });
  it('rechazado: nada se mueve, queda dismissed y no vuelve', async () => {
    await release();
    const s = await suggestion();
    expect(await save(s?.['id'], false)).toMatchObject({ ok: true, accepted: false, transfer_id: null, savings_balance: 0 });
    expect(await state()).toEqual(FREE);
    expect((await admin`select status from public.save_suggestions`)[0]?.['status']).toBe('dismissed');
    expect(await suggestion()).toBeNull();
    expect(await save(s?.['id'], true)).toEqual({ ok: false, error: 'INVALID_STATE' });
    expect(await state()).toEqual(FREE);
  });
  it.each([false, null])('sin confirmación (%s) no pasa nada', async (c) => {
    await release();
    expect(await save((await suggestion())?.['id'], true, c)).toEqual({ ok: false, error: 'APPROVAL_REQUIRED' });
    expect(await state()).toEqual(FREE);
  });
  it('la de otra usuaria no existe', async () => {
    await release();
    expect(await save((await suggestion())?.['id'], true, true, yorgelis)).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(await state()).toEqual(FREE);
  });
  it('saldo insuficiente: ni un centavo, y se puede reintentar', async () => {
    await release();
    const s = await suggestion();
    await admin`update public.accounts set balance_available = 44.99 where user_id = ${gemela} and currency = 'USD'`;
    expect(await save(s?.['id'])).toEqual({ ok: false, error: 'INSUFFICIENT_FUNDS' });
    expect(await state()).toEqual({ ...FREE, available: 44.99 });
    await admin`update public.accounts set balance_available = 45 where user_id = ${gemela} and currency = 'USD'`;
    expect(await save(s?.['id'])).toMatchObject({ ok: true });
    expect(await state()).toMatchObject({ available: 0, savings: 45 });
  });
  it('ocho confirmaciones simultáneas mueven la plata una vez', async () => {
    await release();
    const id = (await suggestion())?.['id'];
    const r = await Promise.all(Array.from({ length: 8 }, () => save(id)));
    expect(r.every((x) => x?.['ok'] === true)).toBe(true);
    expect(r.filter((x) => x?.['replay'] === false)).toHaveLength(1);
    expect(new Set(r.map((x) => x?.['transfer_id'])).size).toBe(1);
    expect(await state()).toEqual({ available: 467.3, held: 0, savings: 45, outs: 1, done: 1 });
  });
});

describe('envío simulado', () => {
  it('la cotización no mueve plata; confirmar sí, por el monto exacto', async () => {
    const { id, res } = await preview(40);
    expect(res).toMatchObject({ ok: true });
    expect(await state()).toEqual(START);
    expect(await confirm(id)).toMatchObject({ ok: true, status: 'completed', transfer_id: res['transfer_id'], replay: false });
    expect(await state()).toEqual({ ...START, available: 22.3, outs: 1, done: 1 });
    const [t] = await admin`select * from public.transfers where id = ${String(res['transfer_id'])}`;
    expect(t).toMatchObject({ kind: 'remittance', simulated: true, beneficiary: { first_name: 'Carmen', country: 'VE', city: 'Maracaibo' } });
    expect(t?.['quote']).toMatchObject({ preview_id: id, rate_usd_ves: 250, fee_usd: 1.5, trm: null, trm_date: null });
    const [m] = await admin`select * from public.movements where user_id = ${gemela} and direction = 'out'`;
    expect(m).toMatchObject({ amount: '40.00', currency: 'USD', counterparty_name: 'Carmen', rail: 'sim_local', status: 'completed' });
  });
  it.each([false, null])('sin confirmación (%s) no se envía', async (c) => {
    const { id } = await preview();
    expect(await confirm(id, c)).toEqual({ ok: false, error: 'APPROVAL_REQUIRED' });
    expect(await state()).toEqual(START);
  });
  it('lo retenido no cuenta como saldo', async () => {
    const { id } = await preview(62.31);
    expect(await confirm(id)).toEqual({ ok: false, error: 'INSUFFICIENT_FUNDS' });
    expect(await state()).toEqual(START);
  });
  it('cotización vencida: no se envía ni después', async () => {
    const { id } = await preview(40, gemela, randomUUID(), -1);
    for (let i = 0; i < 2; i++) expect(await confirm(id)).toEqual({ ok: false, error: 'QUOTE_EXPIRED' });
    expect(await state()).toEqual(START);
    expect((await admin`select status from public.transfers where user_id = ${gemela}`)[0]?.['status']).toBe('cancelled');
  });
  it('el servidor no puede dar más de 60 s', async () => {
    const { res } = await preview(40, gemela, randomUUID(), 3600);
    expect(Date.parse(String(res['expires_at'])) - Date.now()).toBeLessThan(62_000);
  });
  it('ajena, inventada o repetida', async () => {
    const { id } = await preview();
    expect(await confirm(id, true, yorgelis)).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(await confirm(randomUUID())).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect((await preview(10, yorgelis, id)).res).toEqual({ ok: false, error: 'INVALID_STATE' });
    expect(await state()).toEqual(START);
  });
  it.each([0, -5, 1000.01, 10.005, 1.5])('monto %s → INVALID_INPUT', async (a) => {
    expect((await preview(a)).res).toEqual({ ok: false, error: 'INVALID_INPUT' });
  });
  it('ocho confirmaciones simultáneas envían una vez', async () => {
    const { id } = await preview(40);
    const r = await Promise.all(Array.from({ length: 8 }, () => confirm(id)));
    expect(r.every((x) => x?.['ok'] === true)).toBe(true);
    expect(r.filter((x) => x?.['replay'] === false)).toHaveLength(1);
    expect(await state()).toEqual({ ...START, available: 22.3, outs: 1, done: 1 });
  });
  it('dos envíos y un ahorro a la vez no gastan el mismo saldo', async () => {
    await release();
    await admin`update public.accounts set balance_available = 100 where user_id = ${gemela} and currency = 'USD'`;
    const s = await suggestion();
    const [a, b] = [await preview(60), await preview(60)];
    await Promise.all([confirm(a.id), confirm(b.id), save(s?.['id'])]);
    const st = await state();
    // 60 + 45 = 105 > 100: solo cabe uno de los tres.
    expect(st.done).toBe(1);
    expect(st.outs).toBe(1);
    expect([40, 55]).toContain(st.available);
  });
});

describe('reglas en el esquema', () => {
  const insert = (cols: string, vals: string) => admin.unsafe(`insert into public.transfers (user_id, kind, amount, currency, ${cols}) values ('${gemela}', 'fx_local', 10, 'USD', ${vals})`);
  it('completed exige aprobación de la usuaria', async () => {
    await expect(insert('status', `'completed'`)).rejects.toMatchObject(broken);
    const { res } = await preview();
    await expect(admin`update public.transfers set status = 'completed' where id = ${String(res['transfer_id'])}`).rejects.toMatchObject(broken);
  });
  it('no existe un movimiento real ni de monto cero', async () => {
    await expect(insert('status, simulated', `'previewed', false`)).rejects.toMatchObject(broken);
    await expect(admin.unsafe(`insert into public.transfers (user_id, kind, amount, currency, status) values ('${gemela}', 'fx_local', 0, 'USD', 'previewed')`)).rejects.toMatchObject(broken);
  });
  it('una sugerencia por pago y siempre del 10 %', async () => {
    const ins = (p: number) => admin`insert into public.save_suggestions (user_id, movement_id, percent, amount) values (${gemela}, ${DEMO_IDS.movement(2)}, ${p}, 45)`;
    await expect(ins(20)).rejects.toMatchObject(broken);
    await ins(10);
    await expect(ins(10)).rejects.toMatchObject({ code: '23505' });
  });
});

describe('permisos', () => {
  it('cada usuaria lee solo lo suyo', async () => {
    await release(); await suggestion(); await preview(); await preview(20, yorgelis);
    for (const t of ['transfers', 'save_suggestions']) {
      const rows = await asJwt(gemela, (tx) => tx.unsafe(`select user_id from public.${t}`));
      expect(rows.length).toBeGreaterThan(0);
      expect(new Set(rows.map((r) => r['user_id']))).toEqual(new Set([gemela]));
      expect(await asJwt(analista, (tx) => tx.unsafe(`select * from public.${t}`), 'analyst')).toHaveLength(0);
    }
  });
  it.each([
    `insert into public.transfers (user_id, kind, amount, currency, status, user_approved_at) values ('${gemela}', 'fx_local', 10, 'USD', 'completed', now())`,
    `update public.transfers set status = 'completed', user_approved_at = now()`,
    `update public.savings_goals set balance = 999`,
    `insert into public.save_suggestions (user_id, movement_id, amount) values ('${gemela}', '${DEMO_IDS.movement(2)}', 45)`,
    `update public.save_suggestions set status = 'shown'`,
    `update public.fx_cache set value = 1`,
    `select public.create_remittance_preview('${gemela}', gen_random_uuid(), 10, 999999, 0, null, null, now())`,
  ])('la usuaria no puede: %s', async (q) => {
    await expect(asJwt(gemela, (tx) => tx.unsafe(q))).rejects.toMatchObject(denied);
  });
  it('ningún rol de servicio ni de IA mueve plata, aunque suplante los claims', async () => {
    for (const r of ['pc_belo_mock', 'pc_user_agent', 'pc_console', 'pc_compliance'] as const) {
      for (const q of [`apply_savings(gen_random_uuid(), true, true)`, `apply_remittance(gen_random_uuid(), true)`, `pending_save_suggestion()`]) {
        await expect(roles[r].begin(async (tx) => {
          await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: gemela, role: 'authenticated' })}, true)`;
          return tx.unsafe(`select public.${q}`);
        })).rejects.toMatchObject(denied);
      }
    }
    for (const r of ['anon', 'service_role']) {
      await expect(admin.begin(async (tx) => { await tx.unsafe(`set local role ${r}`); return tx.unsafe(`select public.apply_remittance(gen_random_uuid(), true)`); })).rejects.toMatchObject(denied);
    }
  });
  it('sin sesión no hay efecto', async () => {
    const r = await admin.begin(async (tx) => { await tx.unsafe('set local role authenticated'); return tx`select public.apply_remittance(gen_random_uuid(), true) as r`; });
    expect(r[0]?.['r']).toEqual({ ok: false, error: 'FORBIDDEN' });
  });
});

describe('seed', () => {
  it('fx_cache trae un valor marcado como inventado y la consola puede reemplazarlo', async () => {
    const [fx] = await roles.pc_console`select pair, value::float as value, source, as_of::text as as_of from public.fx_cache`;
    // Si alguien ya guardó la TRM real en esta base, el reset no la pisa.
    if (fx?.['source'] === 'placeholder') expect(fx).toEqual({ pair: 'USD/COP', value: 4000, source: 'placeholder', as_of: '2000-01-01' });
    await expect(roles.pc_console.begin(async (tx) => {
      await tx`update public.fx_cache set source = 'inventada'`;
    })).rejects.toMatchObject(broken);
    await expect(roles.pc_user_agent`select * from public.fx_cache`).rejects.toMatchObject(denied);
  });
  it('reset deja transfers, sugerencias y Alcancía en cero', async () => {
    await release();
    await save((await suggestion())?.['id']);
    await reset();
    expect(await state()).toEqual(START);
    expect(await admin`select 1 from public.transfers union all select 1 from public.save_suggestions`).toHaveLength(0);
  });
});
