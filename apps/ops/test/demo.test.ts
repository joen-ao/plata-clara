import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isDemo, newApprovalCode, validDemoKey } from '@/lib/server/demo';
import { FAKE_SMS } from '@/lib/server/demo-sms';
import { MobileHttpError } from '@/lib/mobile/errors';
import { HttpError } from '@/lib/server/http';
import { isAnalystClaims } from '@/lib/server/roles';

const auth = vi.hoisted(() => ({ requireAnalyst: vi.fn() }));
vi.mock('@/lib/server/auth', () => auth);
const db = vi.hoisted(() => ({ consoleSql: vi.fn(), resetDemo: vi.fn(), aiStats: vi.fn(), issueApprovalCode: vi.fn(), logNotice: vi.fn() }));
vi.mock('@/lib/server/console-db', () => db);
const compliance = vi.hoisted(() => ({ readRos: vi.fn(), writeRos: vi.fn() }));
vi.mock('@/lib/server/compliance-db', () => compliance);
vi.mock('@/lib/server/notices', () => ({ welcomeNotices: vi.fn(), noticeReleased: vi.fn() }));
const mobile = vi.hoisted(() => ({ requireUser: vi.fn() }));
vi.mock('@/lib/mobile/session', () => mobile);
const incoming = vi.hoisted(() => ({ onIncomingMovement: vi.fn() }));
vi.mock('@/lib/mobile/incoming-movement', () => incoming);
const facts = vi.hoisted(() => ({ current: { status: 'open', holdStatus: 'in_review' } }));
vi.mock('@/lib/server/cases', async (original) => ({ ...(await original<typeof import('@/lib/server/cases')>()), decisionFacts: async () => facts.current }));

const events = await import('@/app/api/demo/events/route');
const status = await import('@/app/api/demo/status/route');
const ros = await import('@/app/api/console/demo/ros/route');
const approval = await import('@/app/api/console/cases/[id]/approval-code/route');

const KEY = 'k'.repeat(48);
const CASE = '15000000-0000-4000-8000-000000000002';
const EVENT = '17000000-0000-4000-8000-000000000001';
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://localhost${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const asAnalyst = () => auth.requireAnalyst.mockResolvedValue({ id: 'a', email: '', db: {} });
const asNobody = () => auth.requireAnalyst.mockRejectedValue(new HttpError(401, 'UNAUTHENTICATED'));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('puerta de demo', () => {
  it('sin DEMO_MODE=seed todo responde 404, incluso con clave y sesión', async () => {
    asAnalyst();
    for (const mode of ['', 'true', 'SEED']) {
      vi.stubEnv('DEMO_MODE', mode);
      vi.stubEnv('DEMO_KEY', KEY);
      expect((await events.POST(post('/api/demo/events', { type: 'reset' }, { 'x-demo-key': KEY }))).status).toBe(404);
      expect((await status.GET(new Request('http://localhost/api/demo/status', { headers: { 'x-demo-key': KEY } }))).status).toBe(404);
      expect((await ros.POST(post('/api/console/demo/ros', { case_id: CASE, filed: true }))).status).toBe(404);
      expect((await ros.GET(new Request(`http://localhost/x?case_id=${CASE}`))).status).toBe(404);
    }
    expect(db.resetDemo).not.toHaveBeenCalled();
    expect(compliance.writeRos).not.toHaveBeenCalled();
    expect(compliance.readRos).not.toHaveBeenCalled();
  });
  it('con DEMO_MODE exige clave válida o analista', async () => {
    vi.stubEnv('DEMO_MODE', 'seed');
    vi.stubEnv('DEMO_KEY', KEY);
    db.resetDemo.mockResolvedValue(EVENT);
    asNobody();
    const reset = (h?: Record<string, string>) => events.POST(post('/api/demo/events', { type: 'reset' }, h));
    expect((await reset()).status).toBe(401);
    expect((await reset({ 'x-demo-key': 'mala' })).status).toBe(403);
    expect((await reset({ 'x-demo-key': '' })).status).toBe(403);
    expect(db.resetDemo).not.toHaveBeenCalled();
    const ok = await reset({ 'x-demo-key': KEY });
    expect([ok.status, await ok.json()]).toEqual([200, { ok: true, event_id: EVENT }]);
    asAnalyst();
    expect((await reset()).status).toBe(200);
  });
  it('la app dispara eventos solo sobre su propia usuaria y no puede reiniciar', async () => {
    vi.stubEnv('DEMO_MODE', 'seed');
    const sql = vi.fn(async (..._a: unknown[]) => [{ id: EVENT }]);
    db.consoleSql.mockReturnValue(Object.assign(sql, { json: (v: unknown) => v }));
    mobile.requireUser.mockResolvedValue({ id: CASE, db: {} });
    const bearer = { authorization: 'Bearer a.b.c' };
    expect((await events.POST(post('/x', { type: 'reset' }, bearer))).status).toBe(403);
    expect(db.resetDemo).not.toHaveBeenCalled();
    expect((await events.POST(post('/x', { type: 'incoming_payment', scenario: 'carla_unexpected' }, bearer))).status).toBe(200);
    expect(incoming.onIncomingMovement).toHaveBeenCalledWith(CASE, EVENT);
    expect((await events.POST(post('/x', { type: 'incoming_payment', scenario: 'carla_unexpected', user_id: EVENT }, bearer))).status).toBe(400);
  });
  it('los SMS del panel son los de synthetic/sms', () => {
    for (const [k, text] of Object.entries(FAKE_SMS)) {
      const file = readFileSync(new URL(`../../../synthetic/sms/${k.replaceAll('_', '-')}.txt`, import.meta.url), 'utf8');
      expect(file.trim()).toBe(text);
    }
  });
  it('ROS exige analista; la clave de demo no basta', async () => {
    vi.stubEnv('DEMO_MODE', 'seed');
    vi.stubEnv('DEMO_KEY', KEY);
    asNobody();
    expect((await ros.POST(post('/api/console/demo/ros', { case_id: CASE, filed: true }, { 'x-demo-key': KEY }))).status).toBe(401);
    expect(compliance.writeRos).not.toHaveBeenCalled();
    asAnalyst();
    const r = await ros.POST(post('/api/console/demo/ros', { case_id: CASE, filed: true }));
    expect([r.status, await r.json()]).toEqual([200, { ok: true }]);
  });
  it('Expo web local puede llamar con el token de la usuaria; con cookie, otro sitio no', async () => {
    vi.stubEnv('DEMO_MODE', 'seed');
    const web = { origin: 'http://localhost:8081', 'sec-fetch-site': 'same-site' };
    const sql = vi.fn(async (..._a: unknown[]) => [{ id: EVENT }]);
    db.consoleSql.mockReturnValue(Object.assign(sql, { json: (v: unknown) => v }));
    mobile.requireUser.mockResolvedValue({ id: CASE, db: {} });
    asAnalyst();
    const sms = { type: 'fake_sms', scenario: 'llave_bloqueada' };
    const ok = await events.POST(post('/x', sms, { ...web, authorization: 'Bearer a.b.c' }));
    expect([ok.status, ok.headers.get('access-control-allow-origin'), ok.headers.get('access-control-allow-credentials')]).toEqual([200, web.origin, null]);
    const cookie = await events.POST(post('/x', sms, web));
    expect(cookie.status).toBe(403);
    // Un Bearer inválido no cae a la sesión por cookie.
    mobile.requireUser.mockRejectedValue(new MobileHttpError(401));
    expect((await events.POST(post('/x', sms, { ...web, authorization: 'Bearer malo' }))).status).toBe(401);

    for (const route of [events, status]) {
      const pre = route.OPTIONS(new Request('http://localhost/x', { method: 'OPTIONS', headers: web }));
      expect([pre.status, pre.headers.get('access-control-allow-origin')]).toEqual([204, web.origin]);
      const far = route.OPTIONS(new Request('http://localhost/x', { method: 'OPTIONS', headers: { origin: 'https://otro.test' } }));
      expect(far.headers.get('access-control-allow-origin')).toBeNull();
      const cloud = route.OPTIONS(new Request('https://ops.example.com/x', { method: 'OPTIONS', headers: web }));
      expect(cloud.headers.get('access-control-allow-origin')).toBeNull();
    }
    vi.stubEnv('DEMO_MODE', '');
    expect(events.OPTIONS(new Request('http://localhost/x', { method: 'OPTIONS', headers: web })).status).toBe(404);
  });
  it('status: lo lee la usuaria sintética con su sesión', async () => {
    vi.stubEnv('DEMO_MODE', 'seed');
    db.aiStats.mockResolvedValue({ ai_calls: 1, cache_hits: 1, cache_misses: 0, adapter: 'mock' });
    mobile.requireUser.mockResolvedValue({ id: CASE, db: {} });
    const r = await status.GET(new Request('http://localhost/api/demo/status', { headers: { authorization: 'Bearer a.b.c', origin: 'http://localhost:8081' } }));
    expect([r.status, r.headers.get('access-control-allow-origin'), await r.json()]).toEqual([
      200, 'http://localhost:8081', { ai_calls: 1, cache_hits: 1, cache_misses: 0, adapter: 'mock' },
    ]);
  });
  it('una petición de otro sitio no pasa', async () => {
    vi.stubEnv('DEMO_MODE', 'seed');
    asAnalyst();
    expect((await ros.POST(post('/x', { case_id: CASE, filed: true }, { 'sec-fetch-site': 'cross-site' }))).status).toBe(403);
  });
  it('clave: sin configurar o corta nunca es válida', () => {
    expect(validDemoKey('', {})).toBe(false);
    expect(validDemoKey('', { DEMO_KEY: '' })).toBe(false);
    expect(validDemoKey('corta', { DEMO_KEY: 'corta' })).toBe(false);
    expect(validDemoKey(null, { DEMO_KEY: KEY })).toBe(false);
    expect(validDemoKey(KEY.slice(1), { DEMO_KEY: KEY })).toBe(false);
    expect(validDemoKey(KEY, { DEMO_KEY: KEY })).toBe(true);
  });
  it('isDemo solo con el valor exacto', () => {
    expect([isDemo({ DEMO_MODE: 'seed' }), isDemo({ DEMO_MODE: '1' }), isDemo({})]).toEqual([true, false, false]);
  });
});

describe('código de aprobación', () => {
  it('no se emite para escalar fuera de abierto + en revisión, ni sobre un caso cerrado', async () => {
    asAnalyst();
    const call = async (action: string) => (await approval.POST(post('/x', { action }), { params: Promise.resolve({ id: CASE }) })).status;
    try {
      for (const [st, hold] of [['open', 'submitted'], ['waiting_user', 'more_info'], ['escalated', 'in_review'], ['closed', 'released']] as const) {
        facts.current = { status: st, holdStatus: hold };
        expect(await call('escalated'), `${st}/${hold}`).toBe(409);
        expect(await call('approved'), `${st}/${hold}`).toBe(st === 'closed' ? 409 : 200);
      }
      expect(db.issueApprovalCode).toHaveBeenCalledTimes(3);
    } finally {
      facts.current = { status: 'open', holdStatus: 'in_review' };
    }
    expect(await call('escalated')).toBe(200);
  });
  it('siempre 6 dígitos, con ceros a la izquierda', () => {
    const codes = Array.from({ length: 2000 }, newApprovalCode);
    expect(codes.every((c) => /^\d{6}$/.test(c))).toBe(true);
    expect(new Set(codes).size).toBeGreaterThan(1900);
  });
  it('la respuesta lo trae solo en modo demo', async () => {
    asAnalyst();
    const call = async () =>
      (await (
        await approval.POST(post('/x', { action: 'approved' }), { params: Promise.resolve({ id: CASE }) })
      ).json()) as Record<string, unknown>;
    vi.stubEnv('DEMO_MODE', '');
    expect(await call()).toEqual({ issued: true, delivery: 'analyst_device_mock', expires_in_s: 120 });
    vi.stubEnv('DEMO_MODE', 'seed');
    const demo = await call();
    expect(demo['demo_code']).toBe(db.issueApprovalCode.mock.lastCall?.[3]);
  });
});

describe('rol', () => {
  it('solo app_metadata verificado', () => {
    expect(isAnalystClaims({ app_metadata: { role: 'analyst' } })).toBe(true);
    for (const c of [null, {}, { role: 'analyst' }, { user_metadata: { role: 'analyst' } }, { app_metadata: { role: 'user' } }]) {
      expect(isAnalystClaims(c)).toBe(false);
    }
  });
});
