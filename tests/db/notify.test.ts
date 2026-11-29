import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  catalogRenderer, createNotifier, deriveCode, noticeSecretFromEnv, PostgresNoticeStore, seedWelcomeNotices, verifyNotice,
  WELCOME_NOTICES, type PushPayload,
} from '../../packages/notify/src/index';
import { admin, asJwt, closeAll, DEMO_IDS, reset, roles } from './helpers';

const { yorgelis, gemela, analista } = DEMO_IDS;
const denied = { code: '42501' };
const secret = noticeSecretFromEnv(process.env);
const store = new PostgresNoticeStore(roles.pc_console);
const pushes: PushPayload[] = [];
const deps = { store, render: catalogRenderer, secret, push: async (p: PushPayload) => { pushes.push(p); } };
const notifier = createNotifier(deps);
const send = (user_id = yorgelis) =>
  notifier.send({ user_id, message_id: 'MSG_NOTICES_EMPTY', fields: {}, channels: ['push', 'sms'] }).then((r) => r.notification);
const verify = (text: string, user_id = yorgelis) => verifyNotice(deps, { user_id, text });

beforeEach(async () => { await reset(); pushes.length = 0; });
afterAll(closeAll);

describe('registro', () => {
  it('guarda el aviso, el SMS simulado y un push sin contenido', async () => {
    const hold = DEMO_IDS.hold(1);
    const { notification: n, push } = await notifier.send({
      user_id: yorgelis, message_id: 'MSG_SAVE_DONE', fields: { amount: { value: 45, currency: 'USD' } },
      channels: ['in_app', 'push', 'sms'], related_entity: { type: 'hold', id: hold },
    });
    expect(push).toBe('sent');
    expect(pushes).toEqual([{ user_id: yorgelis, body: catalogRenderer('MSG_PUSH_GENERIC', {}, 'push'), data: { notification_id: n.id } }]);
    expect(n.rendered_sms).toBe(catalogRenderer('MSG_SMS_GENERIC', { notice_code: n.code }, 'sms'));
    const [row] = await store.findByCodes(yorgelis, [n.code]);
    expect(row).toEqual(n); // fields y related_entity vuelven como objeto, no como texto doblemente serializado
    // Sin el código del aviso, que es al azar y puede traer «45».
    expect((n.rendered_sms ?? '').replace(n.code, '')).not.toMatch(/45|US/);
  });
  it('código estable y, si choca, usa el sufijo', async () => {
    const id = randomUUID();
    await admin`insert into public.notifications (id, user_id, message_id, code, channels)
      values (${randomUUID()}, ${yorgelis}, 'MSG_X', ${deriveCode(secret, yorgelis, id)}, array['in_app'])`;
    const { notification } = await createNotifier({ ...deps, newId: () => id }).send({
      user_id: yorgelis, message_id: 'MSG_NOTICES_EMPTY', fields: {}, channels: ['in_app'],
    });
    expect(notification.code).toBe(deriveCode(secret, yorgelis, id, 1));
  });
  it('dos envíos simultáneos con el mismo id dejan un solo aviso', async () => {
    const id = randomUUID();
    const one = createNotifier({ ...deps, newId: () => id });
    const r = await Promise.allSettled([1, 2].map(() =>
      one.send({ user_id: yorgelis, message_id: 'MSG_NOTICES_EMPTY', fields: {}, channels: ['in_app'] })));
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect(await admin`select 1 from public.notifications where id = ${id}`).toHaveLength(1);
  });
  it('usuaria inexistente → NOT_FOUND', async () => {
    await expect(send(randomUUID())).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
  it.each([
    [`array['in_app','whatsapp']`, `null`, `'{}'`], [`array['push']`, `null`, `'{}'`], [`array['in_app','sms']`, `null`, `'{}'`],
    [`array['in_app','sms']`, `'ve a www.x.test'`, `'{}'`], [`array['in_app']`, `null`, `'{"a":"http://x.test"}'`],
  ])('la base rechaza canales %s, sms %s, campos %s', async (ch, sms, fields) => {
    await expect(admin.unsafe(`insert into public.notifications (id, user_id, message_id, code, channels, rendered_sms, fields)
      values (gen_random_uuid(), '${yorgelis}', 'MSG_X', 'MANGO-42', ${ch}, ${sms}, ${fields})`)).rejects.toMatchObject({ code: '23514' });
  });
});

describe('verificador contra el registro', () => {
  it('real, modificado, ajeno y falso', async () => {
    const mine = await send();
    const other = await send(gemela);
    const sms = mine.rendered_sms ?? '';
    expect(await verify(sms)).toMatchObject({ verdict: 'genuine', notification_id: mine.id, fields: { sent_at: mine.sent_at } });
    expect((await verify(mine.code)).verdict).toBe('genuine');
    expect((await verify(`${sms} http://x.test`)).verdict).toBe('modified');
    expect((await verify(other.code)).verdict).toBe('not_belo');
    expect((await verify('BELO: su llave Bre-B sera bloqueada hoy. Ingrese a http://belo-verifica.test y confirme su codigo')).verdict).toBe('not_belo');
    const rows = await admin`select input_sha256, input_len, verdict, matched_notification_id, flags from public.verifications where user_id = ${yorgelis} order by created_at`;
    expect(rows.map((r) => r['verdict'])).toEqual(['genuine', 'genuine', 'modified', 'not_belo', 'not_belo']);
    expect(rows.map((r) => r['matched_notification_id'] === mine.id)).toEqual([true, true, true, false, false]);
    expect(JSON.stringify(rows)).not.toContain('Bre-B');
  });
  it('21 simultáneas: pasan exactamente 20, y no afecta a otra usuaria', async () => {
    const r = await Promise.allSettled(Array.from({ length: 21 }, () => verify('mensaje cualquiera')));
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(20);
    expect(r.find((x) => x.status === 'rejected')).toMatchObject({ reason: { code: 'RATE_LIMITED' } });
    expect((await verify('mensaje cualquiera', gemela)).verdict).toBe('not_belo');
    await admin`update public.verifications set created_at = created_at - interval '11 minutes'`;
    expect((await verify('mensaje cualquiera')).verdict).toBe('not_belo');
  });
  it('banderas: solo ids, solo de la dueña, nunca sobre un genuino', async () => {
    const v = await verify('ingrese a http://x.test');
    expect(await store.recordFlags(yorgelis, v.verification_id, ['FLAG_LINK', 'FLAG_URGENCY'])).toBe(true);
    expect(await store.recordFlags(gemela, v.verification_id, ['FLAG_LINK'])).toBe(false);
    await expect(store.recordFlags(yorgelis, v.verification_id, ['texto libre'])).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await expect(admin`update public.verifications set flags = '["hola mundo"]'`).rejects.toMatchObject({ code: '23514' });
    const g = await verify((await send()).code);
    expect(await store.recordFlags(yorgelis, g.verification_id, ['FLAG_LINK'])).toBe(false);
    expect((await admin`select flags from public.verifications where id = ${v.verification_id}`)[0]?.['flags']).toEqual(['FLAG_LINK', 'FLAG_URGENCY']);
  });
  it('un veredicto no puede apuntar al aviso de otra', async () => {
    const other = await send(gemela);
    expect(await store.recordVerification({ user_id: yorgelis, input_sha256: 'a'.repeat(64), input_len: 8, verdict: 'genuine', matched_notification_id: other.id }))
      .toEqual({ ok: false, error: 'NOT_FOUND' });
  });
});

describe('permisos', () => {
  it('cada usuaria lee solo lo suyo', async () => {
    await send(); await send(gemela); await verify('hola hola'); await verify('hola hola', gemela);
    for (const t of ['notifications', 'verifications']) {
      const rows = await asJwt(yorgelis, (tx) => tx.unsafe(`select user_id from public.${t}`));
      expect(rows.length).toBeGreaterThan(0);
      expect(new Set(rows.map((r) => r['user_id']))).toEqual(new Set([yorgelis]));
      expect(await asJwt(analista, (tx) => tx.unsafe(`select * from public.${t}`), 'analyst')).toHaveLength(0);
      for (const r of ['anon', 'service_role']) {
        await expect(admin.begin(async (tx) => { await tx.unsafe(`set local role ${r}`); return tx.unsafe(`select * from public.${t}`); })).rejects.toMatchObject(denied);
      }
    }
  });
  it.each([
    `insert into public.notifications (id, user_id, message_id, code, channels) values (gen_random_uuid(), '${yorgelis}', 'MSG_X', 'MANGO-42', array['in_app'])`,
    `update public.notifications set code = 'MANGO-42'`,
    `delete from public.notifications`,
    `delete from public.verifications`,
    `insert into public.verifications (user_id, input_sha256, input_len, verdict) values ('${yorgelis}', repeat('a', 64), 5, 'not_belo')`,
    `select public.insert_notification(gen_random_uuid(), '${yorgelis}', 'MSG_X', '{}', 'MANGO-42', array['in_app'], null, null)`,
    `select public.notices_for('${gemela}')`,
    `select public.record_verification('${yorgelis}', repeat('a', 64), 5, 'genuine', null)`,
    `select public.record_verification_flags('${yorgelis}', gen_random_uuid(), '[]')`,
    `select demo.seed_welcome_notices('MSG_X', 'MANGO-42', 'MANGO-43')`,
  ])('ni la usuaria ni los demás roles: %s', async (q) => {
    await expect(asJwt(yorgelis, (tx) => tx.unsafe(q))).rejects.toMatchObject(denied);
    for (const r of ['pc_belo_mock', 'pc_user_agent', 'pc_compliance'] as const) await expect(roles[r].unsafe(q)).rejects.toMatchObject(denied);
  });
  it('la consola solo usa funciones: no toca las tablas', async () => {
    for (const t of ['notifications', 'verifications']) await expect(roles.pc_console.unsafe(`select * from public.${t}`)).rejects.toMatchObject(denied);
  });
  it('marcar leído: solo el propio, y la fecha no cambia', async () => {
    const mine = await send();
    const read = (who: string) => asJwt(who, (tx) => tx`select public.mark_notice_read(${mine.id}) as r`).then((r) => r[0]?.['r']);
    expect(await read(gemela)).toBe(false);
    expect(await read(yorgelis)).toBe(true);
    const at = (await store.list(yorgelis)).find((n) => n.id === mine.id)?.read_at;
    expect(await read(yorgelis)).toBe(true);
    expect((await store.list(yorgelis)).find((n) => n.id === mine.id)?.read_at).toBe(at);
    await expect(roles.pc_console`select public.mark_notice_read(${mine.id})`).rejects.toMatchObject(denied);
  });
});

describe('seed', () => {
  it('bienvenida idéntica para Yorgelis y su gemela, hace 10 días', async () => {
    const [a, b] = [await store.list(yorgelis), await store.list(gemela)];
    const strip = (l: typeof a) => l.map((n) => ({ ...n, id: '', user_id: '', code: '' }));
    expect(a).toHaveLength(1);
    expect(strip(a)).toEqual(strip(b));
    const days = (Date.now() - Date.parse(a[0]?.sent_at ?? '')) / 86_400_000;
    expect(Math.abs(days - 10)).toBeLessThan(0.01);
    const body = catalogRenderer(a[0]?.message_id ?? '', a[0]?.fields ?? {}, 'in_app');
    expect((await verify(`${body} ${a[0]?.code}`)).verdict).toBe('genuine');
    expect(a[0]?.code).toBe(deriveCode(secret, yorgelis, WELCOME_NOTICES[0].id));
  });
  it('reset limpia avisos y verificaciones; resembrar no duplica (también como pc_console)', async () => {
    await send(); await verify('hola hola');
    await reset();
    await seedWelcomeNotices(roles.pc_console, secret);
    expect(await admin`select user_id from public.notifications`).toHaveLength(2);
    expect(await admin`select id from public.verifications`).toHaveLength(0);
  });
});
