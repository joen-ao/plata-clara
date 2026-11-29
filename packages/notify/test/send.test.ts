import { describe, expect, it, vi } from 'vitest';
import { createNotifier, type NoticeChannel, type PushPayload, type RenderMessage } from '../src';
import { ME, MemoryStore, SECRET } from './helpers';

/** Renderizador laxo: prueba que `send` protege por sí mismo, aunque el catálogo no lo hiciera. */
const lax: RenderMessage = (id, f) =>
  id === 'MSG_SMS_GENERIC' ? `Belo: código ${String(f['notice_code'])}` : `${id} ${JSON.stringify(f)}`;
const setup = (push?: (p: PushPayload) => Promise<void>) => {
  const store = new MemoryStore();
  return { store, n: createNotifier({ store, render: lax, secret: SECRET, ...(push ? { push } : {}) }) };
};
const base = { user_id: ME, message_id: 'MSG_X', channels: ['in_app'] as NoticeChannel[] };

describe('send', () => {
  it('push con campo amount sale solo con MSG_PUSH_GENERIC y el id del aviso', async () => {
    const push = vi.fn(async () => undefined);
    const { n } = setup(push);
    const r = await n.send({ ...base, fields: { amount: { value: 450, currency: 'USD' } }, channels: ['in_app', 'push'] });
    expect(r.push).toBe('sent');
    expect(push).toHaveBeenCalledExactlyOnceWith({
      user_id: ME, body: 'MSG_PUSH_GENERIC {}', data: { notification_id: r.notification.id },
    });
    // Sin el id: un UUID al azar puede contener «450».
    const sent = JSON.stringify(push.mock.calls).replaceAll(r.notification.id, '');
    expect(sent).not.toMatch(/450|USD|MSG_X/);
    expect(JSON.stringify(push.mock.calls)).not.toContain(r.notification.code);
  });
  it('SMS simulado: solo MSG_SMS_GENERIC con el código', async () => {
    const { n, store } = setup();
    const { notification } = await n.send({ ...base, fields: { amount: { value: 450, currency: 'USD' } }, channels: ['sms'] });
    expect(notification.rendered_sms).toBe(`Belo: código ${notification.code}`);
    expect(store.rows[0]?.channels).toEqual(['in_app', 'sms']);
  });
  it('la bandeja va siempre; sin SMS no hay texto guardado', async () => {
    const { n } = setup();
    const r = await n.send({ ...base, fields: {}, channels: ['push'] });
    expect(r.notification.channels).toEqual(['in_app', 'push']);
    expect(r.notification.rendered_sms).toBeNull();
    expect(r.push).toBe('no_sender');
  });
  it('si el push falla, el aviso queda registrado', async () => {
    const { n, store } = setup(async () => { throw new Error('sin red'); });
    const r = await n.send({ ...base, fields: {}, channels: ['push'] });
    expect(r.push).toBe('failed');
    expect(store.rows).toHaveLength(1);
  });
  it.each(['whatsapp', 'email', 'family_card'])('canal %s no existe', async (c) => {
    const { n, store } = setup();
    await expect(n.send({ ...base, fields: {}, channels: [c as NoticeChannel] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(store.rows).toHaveLength(0);
  });
  it.each([
    'http://x.test', 'hxxps://x.test', 'www.belo.test', 'belo-verifica.co', 'bit.ly/3x', 't.co/a', 'a@b.com', 'belo[.]co',
    'ｂelo．ｃｏ', 'be\u200blo.co', 'тест.рф', '10.0.0.1', 'llama al 300 123 4567', '+57 (300) 1234567',
  ])('rechaza el campo %s, también anidado', async (bad) => {
    const { n, store } = setup();
    for (const fields of [{ payer_name: bad }, { doc: { fields: { payer_name: [bad] } } }]) {
      await expect(n.send({ ...base, fields })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    }
    expect(store.rows).toHaveLength(0);
  });
  it.each(['Brightline Studio LLC', 'Nube Azul S.A.S.', 'Inversiones C.A.', 'St. Claire', "O'Neill", '2026-11', '2026-12-03T10:14:00-05:00', ME])(
    'acepta el valor %s', async (ok) => {
      await expect(setup().n.send({ ...base, fields: { x: ok } })).resolves.toBeDefined();
    },
  );
  it('el catálogo manda: si rechaza, no se registra nada ni se filtra el valor', async () => {
    const store = new MemoryStore();
    const n = createNotifier({ store, render: () => { throw new Error('dato privado'); }, secret: SECRET });
    await expect(n.send({ ...base, fields: {} })).rejects.toThrow(/^(?!.*dato privado)/);
    expect(store.rows).toHaveLength(0);
  });
  it('usuaria inexistente', async () => {
    const { n, store } = setup();
    store.insertErrors = ['NOT_FOUND'];
    await expect(n.send({ ...base, fields: {} })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
