import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { connectBeloMock, MockBeloAdapter, PostgresBeloBackend } from '@plata-clara/belo-mcp';
import { admin, closeAll, DEMO_IDS, reset, roles } from './helpers';

const { yorgelis, gemela, analista } = DEMO_IDS;
const sql = connectBeloMock(process.env['BELO_MOCK_DATABASE_URL'] ?? '');
const port = new MockBeloAdapter(new PostgresBeloBackend(sql));
const ctx = { kind: 'analyst', analystId: analista } as const;
const twinCase = DEMO_IDS.case(2);
const doc = { doc_id: 'DOC_CONTRACT', fields: { payer_name: 'Brightline Studio LLC' } } as const;

beforeEach(reset);
afterAll(async () => { await sql.end(); await closeAll(); });

const issue = async (action: string, code = '246810', caseId = twinCase) => {
  const [r] = await roles.pc_console`select public.issue_approval_code(${caseId}, ${analista}, ${action}, ${code}) as r`;
  return r?.['r'] as { ok: boolean; error?: string };
};
const decide = (decision: 'approved' | 'more_info' | 'escalated' | 'rejected', approval_code = '246810') =>
  port.caseDecision(ctx, { case_id: twinCase, decision, approval_code, ...(decision === 'more_info' ? { requested_doc: doc } : {}) });
const balance = async (u: string) => (await port.getBalances(u)).find((b) => b.currency === 'USD');
const holdRow = async (n: number) => (await admin`select *, xmin::text as xmin from public.holds where id = ${DEMO_IDS.hold(n)}`)[0];
const newDoc = async (user: string, sha = 'a', status = 'done') => {
  const [d] = await admin`insert into public.documents (user_id, storage_path, mime, sha256, kind, extraction_status)
    values (${user}, ${user + '/x.pdf'}, 'application/pdf', ${sha.repeat(64)}, 'invoice', ${status}) returning id`;
  return String(d?.['id']);
};

describe('lecturas', () => {
  it('saldo inicial del guion', async () => {
    expect(await balance(yorgelis)).toEqual({ currency: 'USD', available: 62.3, held: 450 });
  });
  it('movimiento, retención y pasos', async () => {
    expect(await port.listTransactions(yorgelis)).toHaveLength(1);
    const h = await port.getHoldStatus(yorgelis, DEMO_IDS.movement(1));
    expect(h).toMatchObject({ status: 'awaiting_docs', amount: { value: 450, currency: 'USD' } });
    const minutes = (Date.now() - Date.parse(h.created_at)) / 60_000;
    expect(minutes).toBeGreaterThan(189.9);
    expect(minutes).toBeLessThan(191);
    expect(await port.getCaseTimeline(yorgelis, h.id)).toEqual([]);
  });
  it('lo de otra usuaria no existe', async () => {
    for (const p of [
      () => port.getTransaction(yorgelis, DEMO_IDS.movement(2)),
      () => port.getHoldStatus(yorgelis, DEMO_IDS.movement(2)),
      () => port.getCaseTimeline(yorgelis, DEMO_IDS.hold(2)),
      () => port.submitCaseDocs(yorgelis, { hold_id: DEMO_IDS.hold(2), document_refs: [DEMO_IDS.hold(2)] }),
    ]) await expect(p()).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('enviar documentos', () => {
  it('crea el caso y pasa a submitted', async () => {
    const r = await port.submitCaseDocs(yorgelis, { hold_id: DEMO_IDS.hold(1), document_refs: [await newDoc(yorgelis)] });
    expect(r.status).toBe('submitted');
    expect((await port.getCaseTimeline(yorgelis, DEMO_IDS.hold(1))).map((s) => s.step)).toEqual(['submitted']);
    await expect(port.submitCaseDocs(yorgelis, { hold_id: DEMO_IDS.hold(1), document_refs: [await newDoc(yorgelis, 'b')] })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
  it('rechaza documentos ajenos o sin leer', async () => {
    for (const d of [await newDoc(gemela, 'c'), await newDoc(yorgelis, 'd', 'pending')]) {
      await expect(port.submitCaseDocs(yorgelis, { hold_id: DEMO_IDS.hold(1), document_refs: [d] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    }
  });
});

describe('decisión con código humano', () => {
  it('aprobar mueve hold, movimiento y saldo juntos, una sola vez', async () => {
    expect((await issue('approved')).ok).toBe(true);
    expect(await decide('approved')).toEqual({ hold_status: 'released' });
    expect(await balance(gemela)).toEqual({ currency: 'USD', available: 512.3, held: 0 });
    expect((await port.getTransaction(gemela, DEMO_IDS.movement(2))).status).toBe('available');
    // Reusar el código es un conflicto de estado (409), no un código inválido (401).
    await expect(decide('approved')).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(decide('approved', '000000')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    expect(await balance(gemela)).toEqual({ currency: 'USD', available: 512.3, held: 0 });
  });
  it('sin código emitido, vencido, o de otra acción → no pasa nada', async () => {
    await expect(decide('approved')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    await issue('escalated');
    await expect(decide('approved')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    await issue('approved');
    await admin`update public.approval_codes set expires_at = now() - interval '1 second'`;
    await expect(decide('approved')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    expect(await balance(gemela)).toMatchObject({ held: 450 });
  });
  it('5 intentos fallidos bloquean, y no se puede pedir otro código', async () => {
    await issue('approved');
    for (let i = 0; i < 5; i++) await expect(decide('approved', '000000')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    await expect(decide('approved')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    expect((await issue('approved')).ok).toBe(false);
  });
  it('pedir otro código no reinicia los intentos: 5 fallos entre varios códigos bloquean 60 s', async () => {
    for (let i = 0; i < 4; i++) {
      expect(await issue('approved')).toEqual({ ok: true });
      await expect(decide('approved', '000000')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    }
    // Otra acción del mismo caso y analista comparte el contador.
    expect(await issue('escalated')).toEqual({ ok: true });
    await expect(decide('escalated', '000000')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    expect(await issue('approved')).toEqual({ ok: false, error: 'FORBIDDEN' });
    await expect(decide('escalated')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' }); // ni con el bueno
    const [g] = await admin`select extract(epoch from blocked_until - now())::float8 as s from public.approval_guard where case_id = ${twinCase}`;
    expect(g?.['s']).toBeGreaterThan(50);
    expect(g?.['s']).toBeLessThanOrEqual(60);
    // El bloqueo es de ese caso, no de toda la consola.
    expect(await issue('approved', '246810', DEMO_IDS.case(4))).toEqual({ ok: true });
    // Pasados los 60 s vuelve a funcionar, con la cuenta en cero.
    await admin`update public.approval_guard set blocked_until = now() - interval '1 second'`;
    expect(await issue('approved')).toEqual({ ok: true });
    await expect(decide('approved', '000000')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    expect(await issue('approved')).toEqual({ ok: true });
    expect(await decide('approved')).toEqual({ hold_status: 'released' });
  });
  it('solo cuentan los fallos de los últimos 10 minutos y desde el último código usado', async () => {
    const miss = () => expect(decide('more_info', '000000')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    await issue('more_info');
    for (let i = 0; i < 4; i++) await miss();
    await admin`update public.approval_guard set failed_at = array(select t - interval '11 minutes' from unnest(failed_at) t)`;
    await miss();
    expect(await issue('more_info')).toEqual({ ok: true });
    for (let i = 0; i < 3; i++) await miss();
    expect(await decide('more_info')).toEqual({ hold_status: 'more_info' }); // cuarto fallo no bloquea y el acierto limpia
    expect(await issue('more_info')).toEqual({ ok: true });
    for (let i = 0; i < 4; i++) await miss();
    expect(await issue('more_info')).toEqual({ ok: true });
  });
  it('un código vencido cuenta como intento fallido', async () => {
    for (let i = 0; i < 5; i++) {
      expect(await issue('approved')).toEqual({ ok: true });
      await admin`update public.approval_codes set expires_at = now() - interval '1 second'`;
      await expect(decide('approved')).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED' });
    }
    expect(await issue('approved')).toEqual({ ok: false, error: 'FORBIDDEN' });
  });
  it('un código viejo ya usado sigue siendo 409 aunque haya otro vigente, y no gasta el vigente', async () => {
    await issue('more_info', '111111');
    await decide('more_info', '111111');
    await issue('more_info', '222222');
    await expect(decide('more_info', '111111')).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(await decide('more_info', '222222')).toEqual({ hold_status: 'more_info' });
  });
  it('cinco decisiones simultáneas con el mismo código abonan una vez', async () => {
    await issue('approved');
    const r = await Promise.allSettled(Array.from({ length: 5 }, () => decide('approved')));
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect(await balance(gemela)).toMatchObject({ available: 512.3, held: 0 });
  });
  it('pedir más muestra el documento y permite reenviar', async () => {
    await issue('more_info');
    expect(await decide('more_info')).toEqual({ hold_status: 'more_info' });
    expect((await port.getHoldStatus(gemela, DEMO_IDS.movement(2))).missing_item).toEqual(doc);
    await port.submitCaseDocs(gemela, { hold_id: DEMO_IDS.hold(2), document_refs: [await newDoc(gemela)] });
    expect((await port.getHoldStatus(gemela, DEMO_IDS.movement(2))).status).toBe('submitted');
  });
  it('rechazar no libera plata', async () => {
    await issue('rejected');
    expect(await decide('rejected')).toEqual({ hold_status: 'rejected' });
    expect(await balance(gemela)).toMatchObject({ available: 62.3, held: 450 });
  });
  it('un id que no es de analista no decide', async () => {
    const r = await roles.pc_console`select public.issue_approval_code(${twinCase}, ${yorgelis}, 'approved', '111111') as r`;
    expect(r[0]?.['r']).toEqual({ ok: false, error: 'FORBIDDEN' });
  });
});

describe('explicar sin delatar', () => {
  it('escalar o marcar ROS no escribe ni una fila de holds', async () => {
    const before = await holdRow(2);
    const view = await port.getHoldStatus(gemela, DEMO_IDS.movement(2));
    await issue('escalated');
    expect(await decide('escalated')).toEqual({ hold_status: 'in_review' });
    await roles.pc_compliance`update compliance.ros_status set status = 'filed' where case_id = ${twinCase}`;
    expect(await holdRow(2)).toEqual(before); // incluye xmin: ningún UPDATE, ningún evento Realtime
    expect(await port.getHoldStatus(gemela, DEMO_IDS.movement(2))).toEqual(view);
  });
});

describe('escalar: solo caso abierto y retención en revisión', () => {
  const caseStatus = async () => (await admin`select status from public.cases where id = ${twinCase}`)[0]?.['status'];
  const unused = async () => Number((await admin`select count(*) as n from public.approval_codes where case_id = ${twinCase} and action = 'escalated' and used_at is null`)[0]?.['n']);
  const openCase = async (caseId: string) => (await roles.pc_console`select public.open_case(${caseId}, ${analista}) as r`)[0]?.['r'];

  it('esperando a la usuaria: INVALID_STATE, sin gastar el código', async () => {
    await issue('more_info');
    await decide('more_info');
    const before = await holdRow(2);
    await issue('escalated');
    await expect(decide('escalated')).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect([await caseStatus(), await unused()]).toEqual(['waiting_user', 1]);
    expect(await holdRow(2)).toEqual(before);
  });
  it('reenviado y sin abrir: INVALID_STATE; al abrirlo, el mismo código sirve', async () => {
    await issue('more_info');
    await decide('more_info');
    await port.submitCaseDocs(gemela, { hold_id: DEMO_IDS.hold(2), document_refs: [await newDoc(gemela)] });
    await issue('escalated');
    await expect(decide('escalated')).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect([await caseStatus(), await unused()]).toEqual(['open', 1]);
    expect(await openCase(twinCase)).toEqual({ ok: true, opened: true });
    const before = await holdRow(2);
    expect(await decide('escalated')).toEqual({ hold_status: 'in_review' });
    expect(await holdRow(2)).toEqual(before);
  });
  it('un caso ya escalado no se escala otra vez', async () => {
    await issue('escalated');
    await decide('escalated');
    await issue('escalated', '135790');
    await expect(decide('escalated', '135790')).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
  it('invariante: por cualquier camino, escalado implica in_review, y la usuaria ve lo mismo que sin escalar', async () => {
    // Igual que la gemela, pero nadie lo escala nunca.
    await admin`select demo.seed_case(1, interval '2 hours', true)`;
    const control = DEMO_IDS.case(1);
    const each = async (fn: (c: { caseId: string; user: string; n: number }) => Promise<unknown>) => {
      await fn({ caseId: control, user: yorgelis, n: 1 });
      await fn({ caseId: twinCase, user: gemela, n: 2 });
    };
    const act = (caseId: string, decision: 'more_info' | 'escalated' | 'approved', code: string) =>
      port.caseDecision(ctx, { case_id: caseId, decision, approval_code: code, ...(decision === 'more_info' ? { requested_doc: doc } : {}) });
    const same = async (label: string) => {
      const seen: unknown[] = [];
      for (const [u, n] of [[yorgelis, 1], [gemela, 2]] as const) {
        const h = await port.getHoldStatus(u, DEMO_IDS.movement(n));
        seen.push({ status: h.status, missing: h.missing_item, eta: h.eta_minutes, steps: (await port.getCaseTimeline(u, h.id)).map((s) => s.step) });
      }
      expect(seen[1], label).toEqual(seen[0]);
      const bad = await admin`select c.id from public.cases c join public.holds h on h.id = c.hold_id where c.status = 'escalated' and h.status <> 'in_review'`;
      expect(bad, label).toEqual([]);
    };
    const tryEscalate = async (code: string) => {
      await issue('escalated', code);
      return act(twinCase, 'escalated', code).then(() => 'ok', (e: { code: string }) => e.code);
    };

    await each(({ caseId }) => openCase(caseId));
    await each(async ({ caseId }) => { await issue('more_info', '100001', caseId); await act(caseId, 'more_info', '100001'); });
    expect(await tryEscalate('100002')).toBe('INVALID_STATE');
    await same('more_info');
    await each(async ({ user, n }) => port.submitCaseDocs(user, { hold_id: DEMO_IDS.hold(n), document_refs: [await newDoc(user, 'e')] }));
    expect(await tryEscalate('100003')).toBe('INVALID_STATE');
    await same('submitted');
    await each(({ caseId }) => openCase(caseId));
    await same('in_review');
    expect(await tryEscalate('100004')).toBe('ok');
    await same('escalado');
    await each(({ caseId }) => openCase(caseId)); // abrir la página del escalado
    await same('escalado y abierto');
    for (const [u, n] of [[yorgelis, 1], [gemela, 2]] as const) {
      await expect(port.submitCaseDocs(u, { hold_id: DEMO_IDS.hold(n), document_refs: [await newDoc(u, 'f')] })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    }
    await each(async ({ caseId }) => { await issue('more_info', '100005', caseId); await act(caseId, 'more_info', '100005'); });
    await same('devuelto desde escalado');
    await each(async ({ caseId }) => { await issue('approved', '100006', caseId); await act(caseId, 'approved', '100006'); });
    await same('liberado');
  });
  it('enviar y decidir a la vez no se bloquean entre sí', async () => {
    await issue('more_info');
    await decide('more_info');
    const d = await newDoc(gemela);
    await issue('rejected');
    const r = await Promise.allSettled([
      port.submitCaseDocs(gemela, { hold_id: DEMO_IDS.hold(2), document_refs: [d] }), decide('rejected'), openCase(twinCase),
    ]);
    const codes = r.flatMap((x) => (x.status === 'rejected' ? [(x.reason as { code?: string }).code] : []));
    expect(codes.every((c) => c === 'INVALID_STATE')).toBe(true);
  });
});

describe('demo:reset', () => {
  it('dos resets dejan el mismo estado', async () => {
    const snap = async () => JSON.stringify(await admin`select
      (select jsonb_agg(to_jsonb(h) - 'created_at' - 'updated_at' - 'submitted_at' - 'in_review_at' order by h.id) from public.holds h) as holds,
      (select jsonb_agg(to_jsonb(a) - 'created_at' order by a.id) from public.accounts a) as accounts,
      (select jsonb_agg(to_jsonb(s) - 'id' - 'created_at' - 'updated_at' order by s.user_id) from public.savings_goals s) as savings,
      (select jsonb_agg(jsonb_build_object('t', e.event_type, 'p', e.payload, 'm', e.model) order by e.case_id, e.id) from public.case_events e) as events,
      (select jsonb_agg(to_jsonb(d) - 'created_at' order by d.id) from public.documents d) as documents,
      (select jsonb_agg(to_jsonb(c) - 'created_at' - 'updated_at' order by c.id) from public.cases c) as cases, (select count(*) from public.income_sources) as sources,
      (select jsonb_agg(status) from compliance.ros_status) as ros`);
    const a = await snap();
    await issue('approved');
    await decide('approved');
    await newDoc(yorgelis);
    expect(await snap()).not.toBe(a);
    const t = performance.now();
    await reset();
    expect(performance.now() - t).toBeLessThan(10_000);
    expect(await snap()).toBe(a);
  });
  it('la consola puede reiniciar sin ver compliance', async () => {
    await roles.pc_console`select demo.reset()`;
    await expect(roles.pc_user_agent`select demo.reset()`).rejects.toMatchObject({ code: '42501' });
  });
});
