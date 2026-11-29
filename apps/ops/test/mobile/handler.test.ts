import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { BeloError, mobile, userFacingResponse } from '@plata-clara/core';
import { NotifyError } from '@plata-clara/notify';
import { conflict, MobileHttpError } from '@/lib/mobile/errors';

const session = vi.hoisted(() => ({ requireUser: vi.fn() }));
vi.mock('@/lib/mobile/session', () => session);
const audit = vi.hoisted(() => ({ logGuardRejection: vi.fn() }));
vi.mock('@/lib/mobile/audit', () => audit);
const { IdParams, mobileRoute, mobileRouteWith, preflight } = await import('@/lib/mobile/handler');

const USER = { id: '10000000-0000-4000-8000-000000000001', db: {} };
const post = (body: string, headers: Record<string, string> = {}, url = 'http://127.0.0.1:3000/api/x') =>
  new Request(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });
const Res = userFacingResponse({ ok: z.literal(true) });
const route = (run: () => Promise<{ ok: true }>) => mobileRouteWith({ res: Res, name: 'T', run });
const outcome = async (r: Response) => [r.status, await r.json()];

afterEach(() => vi.clearAllMocks());

describe('handler', () => {
  it('sin usuaria no corre nada y el cuerpo es solo MobileError', async () => {
    session.requireUser.mockRejectedValue(new MobileHttpError(401));
    const run = vi.fn();
    const r = await route(run)(post('{}'));
    expect(await outcome(r)).toEqual([401, { error: 'MSG_GENERIC_ERROR' }]);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(run).not.toHaveBeenCalled();
  });
  it('ningún error deja salir detalle', async () => {
    session.requireUser.mockResolvedValue(USER);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const [e, expected] of [
      [new Error('select * from holds; contraseña=x'), [500, { error: 'MSG_GENERIC_ERROR' }]],
      [new BeloError('NOT_FOUND', 'hold 123'), [404, { error: 'MSG_GENERIC_ERROR' }]],
      [new BeloError('FORBIDDEN'), [404, { error: 'MSG_GENERIC_ERROR' }]],
      [new BeloError('INVALID_STATE'), [409, { error: 'MSG_GENERIC_ERROR' }]],
      [new NotifyError('RATE_LIMITED'), [429, { error: 'MSG_GENERIC_ERROR' }]],
      [conflict('MSG_INSUFFICIENT_FUNDS'), [409, { error: 'MSG_INSUFFICIENT_FUNDS' }]],
    ] as const) {
      expect(await outcome(await route(() => Promise.reject(e))(post('{}')))).toEqual(expected);
    }
    expect(JSON.stringify(error.mock.calls)).not.toMatch(/contraseña|select/);
    error.mockRestore();
  });
  it('salida con un campo de más o fuera del esquema → 500 y solo rutas/códigos a auditoría', async () => {
    session.requireUser.mockResolvedValue(USER);
    for (const bad of [{ ok: true, risk_score: 'SECRETO' }, { ok: 'SECRETO' }, null]) {
      const r = await route(() => Promise.resolve(bad as unknown as { ok: true }))(post('{}'));
      expect(await outcome(r)).toEqual([500, { error: 'MSG_GENERIC_ERROR' }]);
    }
    expect(audit.logGuardRejection).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(audit.logGuardRejection.mock.calls)).not.toContain('SECRETO');
  });
  it('un mensaje fuera del catálogo o con campos inválidos tampoco sale', async () => {
    session.requireUser.mockResolvedValue(USER);
    for (const message of [
      { message_id: 'MSG_INVENTADO', fields: {} },
      { message_id: 'MSG_PAYER_UNKNOWN', fields: { texto: 'libre' } },
      { message_id: 'MSG_FILE_SAVED', fields: { payer_name: 'mira http://x.test' } },
    ]) {
      const r = await mobileRoute({ res: 'FromMovementRes', run: async () => ({ message }) as never })(post('{}'));
      expect(r.status).toBe(500);
    }
  });
  it('entrada: tipo, tamaño, JSON, NUL y esquema', async () => {
    session.requireUser.mockResolvedValue(USER);
    const run = vi.fn(async () => ({ ok: true as const }));
    const r = mobileRouteWith({ res: Res, name: 'T', body: mobile.VerifyReq, run });
    const good = JSON.stringify({ text: 'hola hola', input_mode: 'paste' });
    for (const [req, status] of [
      [post(good, { 'content-type': 'text/plain' }), 400],
      [post('{'), 400],
      [post(JSON.stringify({ text: 'a\u0000bcd', input_mode: 'paste' })), 400],
      [post(JSON.stringify({ text: 'ab', input_mode: 'paste' })), 400],
      [post(JSON.stringify({ text: 'hola', input_mode: 'paste', user_ref: USER.id })), 400],
      [post(JSON.stringify({ text: 'x'.repeat(40_000), input_mode: 'paste' })), 413],
    ] as const) {
      expect((await r(req)).status).toBe(status);
    }
    expect(run).not.toHaveBeenCalled();
    expect((await r(post(good))).status).toBe(200);
  });
  it('id mal formado = 404; respuesta vacía = 204', async () => {
    session.requireUser.mockResolvedValue(USER);
    const r = mobileRouteWith({ res: null, name: 'T', params: IdParams, run: async () => null });
    expect((await r(post('{}'), { params: Promise.resolve({ id: "1' or 1=1" }) })).status).toBe(404);
    const ok = await r(post('{}'), { params: Promise.resolve({ id: USER.id }) });
    expect([ok.status, await ok.text()]).toEqual([204, '']);
  });
});

describe('CORS', () => {
  const allowed = (origin: string | null, url: string) =>
    preflight(new Request(url, { method: 'OPTIONS', headers: origin ? { origin } : {} })).headers.get('access-control-allow-origin');
  it('solo origen local contra servidor local', () => {
    expect(allowed('http://localhost:8081', 'http://127.0.0.1:3000/api/x')).toBe('http://localhost:8081');
    expect(allowed('http://localhost:8081', 'http://localhost:3000/api/x')).toBe('http://localhost:8081');
    for (const origin of ['https://evil.test', 'http://localhost.evil.test', 'http://localhost:8081.evil.test', 'null', 'http://127.0.0.1@evil.test', 'http://192.168.0.2:8081']) {
      expect(allowed(origin, 'http://localhost:3000/api/x'), origin).toBeNull();
    }
    expect(allowed('http://localhost:8081', 'https://plata-clara.vercel.app/api/x')).toBeNull();
    expect(allowed(null, 'http://localhost:3000/api/x')).toBeNull();
  });
  it('nunca con credenciales de cookie', () => {
    const h = preflight(new Request('http://localhost:3000/api/x', { method: 'OPTIONS', headers: { origin: 'http://localhost:8081' } })).headers;
    expect(h.get('access-control-allow-credentials')).toBeNull();
  });
});
