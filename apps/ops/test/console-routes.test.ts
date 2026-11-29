import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { canEscalate } from '@/lib/case-rules';
import { CaseDetailRes, ContactReviewReq, DocumentView } from '@/lib/schemas';
import { HttpError } from '@/lib/server/http';
import { trmUrl } from '@/lib/mobile/fx';

const auth = vi.hoisted(() => ({ requireAnalyst: vi.fn() }));
vi.mock('@/lib/server/auth', () => auth);
const pg = vi.hoisted(() => ({ sql: vi.fn() }));
vi.mock('postgres', () => ({ default: () => pg.sql }));
vi.mock('@/lib/server/env', () => ({ serverEnv: () => ({ CONSOLE_DATABASE_URL: 'x' }) }));

const file = await import('@/app/api/console/documents/[id]/file/route');
const contacts = await import('@/app/api/console/contacts/route');
const { aiStats } = await import('@/lib/server/console-db');

const ID = '18000000-0000-4000-8000-000000000002';
const URL_60 = 'http://127.0.0.1:54321/storage/v1/object/sign/documents/a.pdf?token=t';
const ctx = { params: Promise.resolve({ id: ID }) };
const req = (body?: unknown) => new Request('http://localhost/x', body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const createSignedUrl = vi.fn();
const from = vi.fn();
const result = (data: unknown) => {
  const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => ok({ data, error: null }) };
  for (const m of ['select', 'eq', 'order', 'limit']) q[m] = () => q;
  return q;
};
const asAnalyst = (rows: unknown) => {
  from.mockReturnValue(result(rows));
  createSignedUrl.mockResolvedValue({ data: { signedUrl: URL_60 }, error: null });
  auth.requireAnalyst.mockResolvedValue({ id: 'a', email: '', db: { from, storage: { from: () => ({ createSignedUrl }) } } });
};
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('documentos del analista', () => {
  it('se firma al abrir, por 60 s, y no viaja en la página', async () => {
    asAnalyst([{ storage_path: 'u/a.pdf' }]);
    const open = await file.GET(req(), ctx);
    expect([open.status, open.headers.get('location'), open.headers.get('cache-control')]).toEqual([303, URL_60, 'no-store']);
    const preview = await file.POST(req({}), ctx);
    expect(await preview.json()).toEqual({ signed_url: URL_60, expires_in_s: 60 });
    expect(createSignedUrl.mock.calls).toEqual([['u/a.pdf', 60], ['u/a.pdf', 60]]);
    expect(Object.keys(DocumentView.shape)).not.toContain('signed_url');
    expect(Object.keys(CaseDetailRes.shape.documents.element.shape)).not.toContain('storage_path');
  });
  it('cada apertura vuelve a comprobar al analista', async () => {
    for (const [code, status] of [['UNAUTHENTICATED', 401], ['FORBIDDEN', 403]] as const) {
      auth.requireAnalyst.mockRejectedValue(new HttpError(status, code));
      expect((await file.GET(req(), ctx)).status).toBe(status);
      expect((await file.POST(req({}), ctx)).status).toBe(status);
    }
    expect(createSignedUrl).not.toHaveBeenCalled();
  });
  it('sin documento, sin objeto o con id inválido: 404 / 400', async () => {
    asAnalyst([]);
    expect((await file.GET(req(), ctx)).status).toBe(404);
    asAnalyst([{ storage_path: 'u/a.pdf' }]);
    createSignedUrl.mockResolvedValue({ data: null, error: { message: 'Object not found' } });
    expect((await file.POST(req({}), ctx)).status).toBe(404);
    expect((await file.GET(req(), { params: Promise.resolve({ id: '../x' }) })).status).toBe(400);
  });
});

describe('contactos por revisar', () => {
  const row = (id: string, income_sources: unknown) => ({
    id, name: 'Carla Méndez', country: 'US', origin: 'unexpected_payer', created_at: '2026-12-01T12:00:00+00:00', users: { demo_alias: 'yorgelis' }, income_sources,
  });
  it('lista los sueltos y los de fuente aceptada; no los de fuente pendiente o devuelta', async () => {
    const id = (n: number) => `19000000-0000-4000-8000-00000000000${n}`;
    asAnalyst([
      row(id(1), null),
      row(id(2), { payer_name: 'Brightline Studio LLC', status: 'accepted' }),
      row(id(3), { payer_name: 'Brightline Studio LLC', status: 'pending_review' }),
      row(id(4), { payer_name: 'Brightline Studio LLC', status: 'needs_info' }),
    ]);
    const { contacts: list } = (await (await contacts.GET()).json()) as { contacts: { id: string; source_payer: string | null }[] };
    expect(list.map((c) => [c.id, c.source_payer])).toEqual([[id(1), null], [id(2), 'Brightline Studio LLC']]);
  });
  it('acepta uno, con el analista de la sesión; el cuerpo no puede traer otro', async () => {
    asAnalyst([]);
    pg.sql.mockResolvedValue([{ res: { ok: true, status: 'active' } }]);
    const r = await contacts.POST(req({ trusted_contact_id: ID, decision: 'active' }));
    expect([r.status, await r.json()]).toEqual([200, { status: 'active' }]);
    expect(pg.sql.mock.calls[0]?.slice(1)).toEqual([ID, 'a']);
    expect(ContactReviewReq.safeParse({ trusted_contact_id: ID, decision: 'active', analyst_id: ID }).success).toBe(false);
    pg.sql.mockResolvedValue([{ res: { ok: false, error: 'INVALID_STATE' } }]);
    expect((await contacts.POST(req({ trusted_contact_id: ID, decision: 'active' }))).status).toBe(409);
  });
});

describe('estado y entorno de demo', () => {
  it('adapter es el de la configuración leída, no un texto fijo', async () => {
    pg.sql.mockResolvedValue([{ res: { ai_calls: 0, cache_hits: 0, cache_misses: 0 } }]);
    vi.stubEnv('DEMO_MODE', 'seed');
    vi.stubEnv('BELO_ADAPTER', 'mock');
    expect((await aiStats()).adapter).toBe('mock');
    // Una configuración prohibida no se disfraza de "mock".
    vi.stubEnv('BELO_ADAPTER', 'live');
    await expect(aiStats()).rejects.toThrow();
    vi.stubEnv('DEMO_MODE', '');
    expect((await aiStats()).adapter).toBe('live');
  });
  it('env:local deja la TRM pública y la app la acepta', () => {
    const script = readFileSync(new URL('../../../scripts/env-local.ts', import.meta.url), 'utf8');
    const url = /TRM_SOURCE_URL: '([^']+)'/.exec(script)?.[1] ?? '';
    expect(parseEnv(`TRM_SOURCE_URL=${url}`)['TRM_SOURCE_URL']).toBe(url);
    expect(trmUrl(url)?.toString()).toBe('https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciadesde%20DESC');
  });
  it('escalar: solo abierto y en revisión', () => {
    expect(canEscalate('open', 'in_review')).toBe(true);
    for (const [s, h] of [['open', 'submitted'], ['open', 'more_info'], ['waiting_user', 'more_info'], ['escalated', 'in_review'], ['closed', 'released']] as const) {
      expect(canEscalate(s, h)).toBe(false);
    }
  });
});
