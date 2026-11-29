import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { admin, closeAll, DEMO_IDS, env, reset, roles } from './helpers';

type Change = { eventType: string; table: string; new: Record<string, unknown>; old: Record<string, unknown> };
const client = createClient(env.SUPABASE_URL, process.env['SUPABASE_ANON_KEY'] ?? '', { auth: { persistSession: false } });
const events: Change[] = [];
const moves: Change[] = [];
/** Lo que pide la app: solo esto. */
const minimal: Change[] = [];
const filter = `user_id=eq.${DEMO_IDS.gemela}`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (ok: () => boolean, ms = 6000) => {
  for (const end = Date.now() + ms; Date.now() < end && !ok(); ) await wait(50);
};

beforeAll(async () => {
  await reset();
  const { data, error } = await client.auth.signInWithPassword({ email: 'gemela.demo@plataclara.test', password: env.DEMO_USER_PASSWORD });
  if (error) throw error;
  await client.realtime.setAuth(data.session.access_token);
  await new Promise<void>((resolve, reject) => {
    client
      .channel('t')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'holds', filter }, (p) => events.push(p as Change))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'movements', filter }, (p) => moves.push(p as Change))
      .subscribe((s) => (s === 'SUBSCRIBED' ? resolve() : s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' ? reject(new Error(s)) : undefined));
  });
  await new Promise<void>((resolve, reject) => {
    client
      .channel('minimo')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'movements', filter, select: ['id', 'user_id', 'status'] }, (p) => minimal.push(p as Change))
      .subscribe((s) => (s === 'SUBSCRIBED' ? resolve() : s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' ? reject(new Error(s)) : undefined));
  });
  await wait(2000);
  for (const l of [events, moves, minimal]) l.length = 0; // el eco del reset puede llegar tarde
}, 20_000);
afterAll(async () => {
  await client.removeAllChannels();
  await closeAll();
});

describe('Realtime de la usuaria', () => {
  it('escalar y marcar ROS no emiten ningún evento', async () => {
    await admin`update public.cases set status = 'escalated' where id = ${DEMO_IDS.case(2)}`;
    await roles.pc_compliance`update compliance.ros_status set status = 'filed' where case_id = ${DEMO_IDS.case(2)}`;
    await wait(2000);
    expect(events).toEqual([]);
    expect([...moves, ...minimal]).toEqual([]);
  });
  it('un pago de un conocido (sin aviso) llega como movimiento, sin columnas internas', async () => {
    const t = performance.now();
    const [r] = await roles.pc_console`select demo.incoming_payment(${DEMO_IDS.gemela}, 'brightline_monthly') as id`;
    await until(() => moves.length > 0);
    expect(performance.now() - t).toBeLessThan(3000);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ eventType: 'INSERT', new: { id: r?.['id'], user_id: DEMO_IDS.gemela, status: 'available' } });
    // Realtime (wal2json) no respeta la lista de columnas de la publicación: sin `select` manda lo que ella puede leer, nada más.
    const readable = await admin`select a.attname from pg_attribute a where a.attrelid = 'public.movements'::regclass and a.attnum > 0
      and has_column_privilege('authenticated', a.attrelid, a.attnum, 'select')`;
    expect(Object.keys(moves[0]?.new ?? {}).sort()).toEqual(readable.map((c) => c['attname'] as string).sort());
    expect(moves[0]?.new).not.toHaveProperty('scenario_tag');
    await until(() => minimal.length > 0, 2000);
    expect(minimal).toHaveLength(1);
    expect(minimal[0]?.new).toEqual({ id: r?.['id'], user_id: DEMO_IDS.gemela, status: 'available' });
    expect(events).toEqual([]);
  });
  it('un cambio de estado llega igual de corto, con solo la clave en lo anterior', async () => {
    await admin`update public.movements set status = 'completed' where id = ${String(minimal[0]?.new['id'])}`;
    await until(() => minimal.length > 1 && moves.length > 1);
    expect(minimal[1]?.new).toEqual({ id: minimal[0]?.new['id'], user_id: DEMO_IDS.gemela, status: 'completed' });
    expect(Object.keys(moves[1]?.old ?? {})).toEqual(['id']);
  });
  it('un cambio real llega en menos de 3 s y sin columnas internas', async () => {
    const t = performance.now();
    await admin`update public.holds set status = 'more_info', updated_at = now() where id = ${DEMO_IDS.hold(2)}`;
    await until(() => events.length > 0);
    expect(performance.now() - t).toBeLessThan(3000);
    expect(events).toHaveLength(1);
    expect(events[0]?.new['status']).toBe('more_info');
    expect(events[0]?.new).not.toHaveProperty('updated_at');
  });
  it('lo de otra usuaria no llega', async () => {
    const n = events.length;
    await admin`update public.holds set status = 'more_info' where id = ${DEMO_IDS.hold(1)}`;
    const m = moves.length;
    await roles.pc_console`select demo.incoming_payment(${DEMO_IDS.yorgelis}, 'brightline_monthly')`;
    await wait(1500);
    expect(events).toHaveLength(n);
    expect(moves).toHaveLength(m);
  });
  it('solo están publicadas holds, notifications y lo mínimo de movements', async () => {
    const r = await admin`select schemaname || '.' || tablename as t, attnames from pg_publication_tables where pubname = 'supabase_realtime' order by 1`;
    expect(r.map((x) => x['t'])).toEqual(['public.holds', 'public.movements', 'public.notifications']);
    expect(String(r[1]?.['attnames'])).toBe('id,user_id,status');
    const [c] = await admin`select relreplident from pg_class where oid = 'public.movements'::regclass`;
    expect(c?.['relreplident']).toBe('d');
  });
});
