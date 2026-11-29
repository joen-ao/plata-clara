import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { admin, asJwt, closeAll, DEMO_IDS, reset, roles } from './helpers';

const { yorgelis, gemela, analista } = DEMO_IDS;
const denied = { code: '42501' };
const twin = DEMO_IDS.case(2);
const fresh = DEMO_IDS.case(3); // relleno en `submitted`
type Res = { ok: boolean; error?: string; opened?: boolean; status?: string };

beforeEach(reset);
afterAll(closeAll);

const open = async (caseId: string, analyst: string = analista) =>
  (await roles.pc_console`select public.open_case(${caseId}, ${analyst}) as r`)[0]?.['r'] as Res;
const review = async (id: string, status: string, analyst: string = analista) =>
  (await roles.pc_console`select public.review_income_source(${id}, ${analyst}, ${status}) as r`)[0]?.['r'] as Res;
const hold = async (n: number) => (await admin`select *, xmin::text as xmin from public.holds where id = ${DEMO_IDS.hold(n)}`)[0];
const opened = async (caseId: string) =>
  Number((await admin`select count(*) as n from public.case_events where case_id = ${caseId} and event_type = 'analyst_opened'`)[0]?.['n']);

async function newSource(user: string) {
  return asJwt(user, async (tx) => {

    const id = (await tx`select gen_random_uuid() as id`)[0]?.['id'] as string;
    await tx`insert into public.income_sources (id, user_id, type, payer_name, periodicity) values (${id}, ${user}, 'client', 'Brightline Studio LLC', 'monthly')`;
    await tx`insert into public.trusted_contacts (user_id, income_source_id, name, name_normalized, origin) values (${user}, ${id}, 'Brightline Studio LLC', 'brightline studio', 'file')`;
    return id;
  });
}
const contacts = async (source: string) =>
  (await admin`select status from public.trusted_contacts where income_source_id = ${source}`).map((r) => r['status']);

describe('open_case', () => {
  it('la primera apertura pasa a in_review y deja un solo evento', async () => {
    expect((await hold(3))?.['status']).toBe('submitted');
    expect(await open(fresh)).toEqual({ ok: true, opened: true });
    const after = await hold(3);
    expect(after).toMatchObject({ status: 'in_review' });
    expect(after?.['in_review_at']).toBeInstanceOf(Date);
    expect(await open(fresh)).toEqual({ ok: true, opened: false });
    expect(await hold(3)).toEqual(after); // incluye xmin: la segunda vez no escribe
    expect(await opened(fresh)).toBe(1);
  });
  it('un caso ya en revisión solo registra la apertura, una vez', async () => {
    const before = await hold(2);
    expect(await open(twin)).toEqual({ ok: true, opened: false });
    await open(twin);
    expect(await hold(2)).toEqual(before);
    expect(await opened(twin)).toBe(1);
  });
  it('abrir un caso escalado en revisión no escribe nada en holds', async () => {
    await admin`update public.cases set status = 'escalated' where id = ${twin}`;
    const before = await hold(2);
    expect(await open(twin)).toEqual({ ok: true, opened: false });
    expect(await hold(2)).toEqual(before);
    expect(await opened(twin)).toBe(1);
  });
  it('un escalado anterior que quedó en submitted sale de ahí al abrirlo, como cualquier otro', async () => {
    await admin`update public.cases set status = 'escalated' where id = ${fresh}`;
    expect(await open(fresh)).toEqual({ ok: true, opened: true });
    expect(await hold(3)).toMatchObject({ status: 'in_review' });
    expect((await admin`select status from public.cases where id = ${fresh}`)[0]?.['status']).toBe('escalated');
  });
  it.each(['closed', 'waiting_user'])('un caso %s no escribe nada en holds', async (status) => {
    await admin`update public.cases set status = ${status} where id = ${fresh}`;
    const before = await hold(3);
    expect(await open(fresh)).toEqual({ ok: true, opened: false });
    expect(await hold(3)).toEqual(before);
    expect(await opened(fresh)).toBe(0);
  });
  it('dos aperturas simultáneas dejan un evento', async () => {
    const r = await Promise.all([open(fresh), open(fresh)]);
    expect(r.filter((x) => x.opened)).toHaveLength(1);
    expect(await opened(fresh)).toBe(1);
  });
  it('exige un analista real y un caso que exista', async () => {
    expect(await open(fresh, yorgelis)).toEqual({ ok: false, error: 'FORBIDDEN' });
    expect(await open(DEMO_IDS.case(9))).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect((await hold(3))?.['status']).toBe('submitted');
  });
});

describe('review_income_source', () => {
  it('aceptar activa los contactos vinculados y queda auditado', async () => {
    const id = await newSource(yorgelis);
    const other = await newSource(gemela);
    expect(await contacts(id)).toEqual(['pending_review']);
    expect(await review(id, 'accepted')).toEqual({ ok: true, status: 'accepted' });
    expect(await contacts(id)).toEqual(['active']);
    expect(await contacts(other)).toEqual(['pending_review']);
    const log = await admin`select actor_type, actor_id, action from public.audit_log where entity_id = ${id}`;
    expect(log).toEqual([expect.objectContaining({ actor_type: 'analyst', actor_id: analista, action: 'income_source_accepted' })]);
  });
  it('pedir corrección no activa contactos', async () => {
    const id = await newSource(yorgelis);
    expect(await review(id, 'needs_info')).toEqual({ ok: true, status: 'needs_info' });
    expect(await contacts(id)).toEqual(['pending_review']);
  });
  it('se revisa una sola vez', async () => {
    const id = await newSource(yorgelis);
    await review(id, 'needs_info');
    expect(await review(id, 'accepted')).toEqual({ ok: false, error: 'INVALID_STATE' });
  });
  it('rechaza estados inventados, ids de usuaria y expedientes inexistentes', async () => {
    const id = await newSource(yorgelis);
    expect(await review(id, 'pending_review')).toEqual({ ok: false, error: 'INVALID_INPUT' });
    expect(await review(id, 'accepted', yorgelis)).toEqual({ ok: false, error: 'FORBIDDEN' });
    expect(await review(DEMO_IDS.case(9), 'accepted')).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect((await admin`select status from public.income_sources where id = ${id}`)[0]?.['status']).toBe('pending_review');
  });
});

describe('review_trusted_contact', () => {
  const contact = async (user: string, sourceId: string | null = null) =>
    asJwt(user, async (tx) => {
      const id = (await tx`select gen_random_uuid() as id`)[0]?.['id'] as string;
      await tx`insert into public.trusted_contacts (id, user_id, income_source_id, name, name_normalized, origin)
        values (${id}, ${user}, ${sourceId}, 'Carla Méndez', 'carla mendez', 'unexpected_payer')`;
      return id;
    });
  const accept = async (id: string, analyst: string = analista) =>
    (await roles.pc_console`select public.review_trusted_contact(${id}, ${analyst}) as r`)[0]?.['r'] as Res;
  const status = async (id: string) => (await admin`select status from public.trusted_contacts where id = ${id}`)[0]?.['status'];

  it('suelto: lo acepta una persona, una vez, y queda auditado', async () => {
    const id = await contact(yorgelis);
    const before = await hold(1);
    expect(await status(id)).toBe('pending_review');
    expect(await accept(id)).toEqual({ ok: true, status: 'active' });
    expect(await accept(id)).toEqual({ ok: false, error: 'INVALID_STATE' });
    expect(await status(id)).toBe('active');
    expect(await hold(1)).toEqual(before); // no toca la retención
    expect(await admin`select actor_type, actor_id, action from public.audit_log where entity_id = ${id}`)
      .toEqual([{ actor_type: 'analyst', actor_id: analista, action: 'trusted_contact_accepted' }]);
  });
  it('agregado a una fuente ya aceptada: sigue pendiente hasta que alguien lo acepta', async () => {
    const source = await newSource(yorgelis);
    await review(source, 'accepted');
    const id = await contact(yorgelis, source);
    expect(await status(id)).toBe('pending_review');
    expect(await accept(id)).toEqual({ ok: true, status: 'active' });
  });
  it('el de una fuente sin aceptar se revisa con su fuente', async () => {
    const id = await contact(yorgelis, await newSource(yorgelis));
    expect(await accept(id)).toEqual({ ok: false, error: 'INVALID_STATE' });
    expect(await status(id)).toBe('pending_review');
  });
  it('exige un analista real y un contacto que exista', async () => {
    const id = await contact(yorgelis);
    expect(await accept(id, yorgelis)).toEqual({ ok: false, error: 'FORBIDDEN' });
    expect(await accept(DEMO_IDS.case(9))).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(await status(id)).toBe('pending_review');
  });
});

describe('permisos', () => {
  const calls = [
    `select public.open_case('${fresh}', '${analista}')`,
    `select public.review_income_source('${fresh}', '${analista}', 'accepted')`,
    `select public.log_demo_event('reset', 'x')`,
    `select public.demo_ai_stats()`,
    `select public.log_notice_sent('${fresh}', 'MSG_CASE_RELEASED')`,
    `select public.log_notice_failed('${fresh}', 'MSG_CASE_RELEASED')`,
    `select public.review_trusted_contact('${fresh}', '${analista}')`,
  ];
  it.each(calls)('ni usuaria, ni analista, ni IA, ni mock: %s', async (q) => {
    await expect(asJwt(yorgelis, (tx) => tx.unsafe(q))).rejects.toMatchObject(denied);
    await expect(asJwt(analista, (tx) => tx.unsafe(q), 'analyst')).rejects.toMatchObject(denied);
    for (const r of ['pc_user_agent', 'pc_belo_mock', 'pc_compliance'] as const) {
      await expect(roles[r].unsafe(q)).rejects.toMatchObject(denied);
    }
    for (const r of ['anon', 'service_role']) {
      await expect(admin.begin(async (tx) => { await tx.unsafe(`set local role ${r}`); return tx.unsafe(q); })).rejects.toMatchObject(denied);
    }
  });
  it('pc_console no lee ni escribe estas tablas directamente', async () => {
    for (const q of [
      'select * from public.cases',
      `update public.holds set status = 'released'`,
      `update public.income_sources set status = 'accepted'`,
      'select * from public.approval_codes',
      'select * from public.approval_guard',
      `select public.approval_failed('${fresh}', '${analista}')`,
      `update public.trusted_contacts set status = 'active'`,
      `insert into public.demo_events (type) values ('reset')`,
    ]) await expect(roles.pc_console.unsafe(q)).rejects.toMatchObject(denied);
  });
});

describe('segregación del interruptor ROS', () => {
  it('cambiar ros_status no toca holds, casos, auditoría ni avisos', async () => {
    const snap = async () => JSON.stringify(await admin`select
      (select jsonb_agg(to_jsonb(h) || jsonb_build_object('x', h.xmin::text) order by h.id) from public.holds h) as holds,
      (select jsonb_agg(to_jsonb(c) || jsonb_build_object('x', c.xmin::text) order by c.id) from public.cases c) as cases,
      (select count(*) from public.case_events) as events,
      (select count(*) from public.audit_log) as audit,
      (select count(*) from public.notifications) as notices,
      (select count(*) from public.demo_events) as demo`);
    const before = await snap();
    await roles.pc_compliance`update compliance.ros_status set status = 'filed', updated_by = ${analista}, updated_at = now() where case_id = ${twin}`;
    expect(await snap()).toBe(before);
  });
  it('pc_compliance no lee holds', async () => {
    await expect(roles.pc_compliance`select * from public.holds`).rejects.toMatchObject(denied);
  });
});

describe('eventos de demo y avisos', () => {
  it('registra el evento y cuenta la IA', async () => {
    const [r] = await roles.pc_console`select public.log_demo_event('reset', 'test') as id`;
    expect(await admin`select type, triggered_by from public.demo_events where id = ${r?.['id']}`).toEqual([{ type: 'reset', triggered_by: 'test' }]);
    await admin`insert into public.audit_log (actor_type, action, cache_hit) values ('ai', 'x', true), ('ai', 'x', false), ('analyst', 'x', null)`;
    const [s] = await roles.pc_console`select public.demo_ai_stats() as r`;
    expect(s?.['r']).toEqual({ ai_calls: 2, cache_hits: 1, cache_misses: 1 });
  });
  it('notice_sent guarda solo el ID del catálogo', async () => {
    const log = async (c: string, m: string) => (await roles.pc_console`select public.log_notice_sent(${c}, ${m}) as r`)[0]?.['r'];
    expect(await log(fresh, 'MSG_CASE_RELEASED')).toBe(true);
    expect(await log(fresh, 'texto libre')).toBe(false);
    expect(await log(DEMO_IDS.case(9), 'MSG_CASE_RELEASED')).toBe(false);
    const ev = await admin`select actor_type, payload from public.case_events where case_id = ${fresh} and event_type = 'notice_sent'`;
    expect(ev).toEqual([{ actor_type: 'system', payload: { message_id: 'MSG_CASE_RELEASED' } }]);
    const failed = async (m: string) => (await roles.pc_console`select public.log_notice_failed(${fresh}, ${m}) as r`)[0]?.['r'];
    expect([await failed('MSG_CASE_RELEASED'), await failed('texto libre')]).toEqual([true, false]);
    expect(await admin`select actor_type, payload from public.case_events where case_id = ${fresh} and event_type = 'notice_failed'`)
      .toEqual([{ actor_type: 'system', payload: { message_id: 'MSG_CASE_RELEASED' } }]);
  });
});
