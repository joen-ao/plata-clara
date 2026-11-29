import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApi, errorIdOf, storageUrl } from '../lib/api-client';

const id = '00000000-0000-4000-8000-000000000001';
const hold = {
  id, movement_id: id, amount: { value: 450, currency: 'USD' }, public_category: 'HOLD_CAT_SOURCE_OF_FUNDS', required_docs: [], status: 'in_review',
  missing_item: null, eta_minutes: 240, created_at: '2026-12-01T10:00:00Z', released_at: null,
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const make = (respond: (url: string, init: RequestInit) => Promise<Response>, token: string | null = 'tok', timeoutMs = 50) => {
  const fetch = vi.fn(respond);
  return { fetch, api: createApi({ baseUrl: 'http://api.test/', supabaseUrl: 'http://sb.test', getToken: async () => token, fetch, timeoutMs }) };
};
const code = (p: Promise<unknown>) => p.then(() => 'ok', (e: unknown) => errorIdOf(e));

describe('cliente de la API', () => {
  it('manda la sesión y valida la respuesta', async () => {
    const { api, fetch } = make(async () => json({ holds: [hold] }));
    expect((await api.holds()).holds).toHaveLength(1);
    expect(fetch.mock.calls[0]?.[0]).toBe('http://api.test/api/holds');
    expect(new Headers(fetch.mock.calls[0]?.[1].headers).get('authorization')).toBe('Bearer tok');
  });
  it.each(['risk_score', 'ros_status', 'reason', 'escalated'])('rechaza el campo extra %s', async (extra) => {
    const { api } = make(async () => json({ holds: [{ ...hold, [extra]: 'x' }] }));
    expect(await code(api.holds())).toBe('MSG_GENERIC_ERROR');
  });
  it('rechaza un mensaje fuera del catálogo o con campos de más', async () => {
    const notice = (message: unknown) => ({ notices: [{ id, message, code: 'MANGO-42', sent_at: '2026-12-01T10:00:00Z', read: false, related_entity: null }] });
    expect(await code(make(async () => json(notice({ message_id: 'MSG_LIBRE', fields: {} }))).api.notices())).toBe('MSG_GENERIC_ERROR');
    expect(await code(make(async () => json(notice({ message_id: 'MSG_CASE_SENT', fields: { x: 'hola' } }))).api.notices())).toBe('MSG_GENERIC_ERROR');
    expect(await code(make(async () => json(notice({ message_id: 'MSG_CASE_SENT', fields: {} }))).api.notices())).toBe('ok');
  });
  it('un veredicto no acepta banderas ni texto', async () => {
    const res = { verdict: 'not_belo', message: { message_id: 'MSG_VERIFY_NOT_BELO', fields: {} } };
    const call = (body: unknown) => code(make(async () => json(body)).api.verify({ text: 'hola Belo', input_mode: 'paste' }));
    expect(await call(res)).toBe('ok');
    expect(await call({ ...res, flags: [] })).toBe('MSG_GENERIC_ERROR');
  });
  it('traduce errores de la API solo si son del catálogo', async () => {
    const fail = (body: unknown, status: number) => code(make(async () => json(body, status)).api.confirmRemittance({ preview_id: id, user_confirmed: true, device_auth: 'tap_twice' }));
    expect(await fail({ error: 'MSG_QUOTE_EXPIRED' }, 409)).toBe('MSG_QUOTE_EXPIRED');
    expect(await fail({ error: 'texto libre' }, 400)).toBe('MSG_GENERIC_ERROR');
    expect(await fail({ error: 'MSG_QUOTE_EXPIRED', detail: 'x' }, 409)).toBe('MSG_GENERIC_ERROR');
  });
  it('sin red, tiempo agotado y cuerpo roto', async () => {
    expect(await code(make(async () => { throw new TypeError('network'); }).api.holds())).toBe('MSG_OFFLINE');
    const hang = make((_u, init) => new Promise((_r, reject) => init.signal?.addEventListener('abort', () => reject(new Error('abort')))));
    expect(await code(hang.api.holds())).toBe('MSG_GENERIC_ERROR');
    expect(await code(make(async () => new Response('<html>', { status: 200 })).api.holds())).toBe('MSG_GENERIC_ERROR');
  });
  it('sin sesión, petición inválida o id raro no sale nada a la red', async () => {
    const none = make(async () => json({}), null);
    expect(await code(none.api.holds())).toBe('MSG_GENERIC_ERROR');
    const bad = make(async () => json({}));
    expect(await code(bad.api.hold('../demo/events'))).toBe('MSG_GENERIC_ERROR');
    expect(await code(bad.api.declare({ transcript: 'ab', input_mode: 'text' }))).toBe('MSG_GENERIC_ERROR');
    expect(await code(bad.api.previewRemittance({ amount_usd: 5000, beneficiary_id: 'seed-mama' }))).toBe('MSG_GENERIC_ERROR');
    expect(none.fetch).not.toHaveBeenCalled();
    expect(bad.fetch).not.toHaveBeenCalled();
  });
  it('marcar leído acepta 204 sin cuerpo', async () => {
    const { api, fetch } = make(async () => new Response(null, { status: 204 }));
    await expect(api.readNotice(id)).resolves.toBeUndefined();
    expect(fetch.mock.calls[0]?.[1].method).toBe('POST');
  });
  it('sube los bytes tal cual, sin la sesión y solo al Storage propio', async () => {
    const { api, fetch } = make(async () => new Response(null, { status: 200 }));
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    await api.putBytes('http://otro.test/storage/v1/object/upload/sign/documents/a.pdf?token=t', bytes, 'application/pdf');
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe('http://sb.test/storage/v1/object/upload/sign/documents/a.pdf?token=t');
    expect(init?.body).toBe(bytes);
    expect(new Headers(init?.headers).has('authorization')).toBe(false);
    expect(() => storageUrl('http://otro.test/robar', 'http://sb.test')).toThrow(ApiError);
  });
});
