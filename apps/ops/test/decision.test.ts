import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BeloError } from '@plata-clara/core';

const auth = vi.hoisted(() => ({ requireAnalyst: vi.fn() }));
vi.mock('@/lib/server/auth', () => auth);
const belo = vi.hoisted(() => ({ caseDecision: vi.fn() }));
vi.mock('@/lib/server/belo', () => ({ beloPort: () => belo }));
const cases = vi.hoisted(() => ({ decisionFacts: vi.fn() }));
vi.mock('@/lib/server/cases', async (original) => ({ ...(await original<typeof import('@/lib/server/cases')>()), ...cases }));
const db = vi.hoisted(() => ({ unsafe: vi.fn(), logNotice: vi.fn() }));
vi.mock('@/lib/server/console-db', () => ({ consoleSql: () => ({ unsafe: db.unsafe }), logNotice: db.logNotice }));

const { POST } = await import('@/app/api/console/cases/[id]/decision/route');
const { releaseNoticeId } = await import('@/lib/server/notices');

const CASE = '15000000-0000-4000-8000-000000000002';
const HOLD = '14000000-0000-4000-8000-000000000002';
const USER = '10000000-0000-4000-8000-000000000002';
const SENT = [{ r: { ok: true, sent_at: '2026-12-01T12:00:00Z' } }];
const DUPLICATE = [{ r: { ok: false, error: 'DUPLICATE' } }];
const facts = (over = {}) => ({ status: 'open', holdStatus: 'in_review', holdId: HOLD, userId: USER, holdCreatedAt: new Date(Date.now() - 192 * 60_000).toISOString(), doc_options: [], ...over });
const decide = async (decision: string) => {
  const req = new Request('http://localhost/x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ decision, approval_code: '123456' }) });
  const r = await POST(req, { params: Promise.resolve({ id: CASE }) });
  return [r.status, await r.json()];
};
const RELEASED = [200, { case_status: 'closed', hold_status: 'released' }];

beforeEach(() => {
  vi.stubEnv('NOTICE_HMAC_SECRET', 'a'.repeat(64));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  auth.requireAnalyst.mockResolvedValue({ id: USER, email: '', db: {} });
  cases.decisionFacts.mockResolvedValue(facts());
  belo.caseDecision.mockResolvedValue({ hold_status: 'released' });
  db.unsafe.mockResolvedValue(SENT);
  db.logNotice.mockResolvedValue(undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('aviso de liberación', () => {
  it('sale con lo leído antes de decidir: después no se vuelve a leer el caso', async () => {
    cases.decisionFacts.mockResolvedValueOnce(facts()).mockRejectedValue(new Error('la base se cayó'));
    expect(await decide('approved')).toEqual(RELEASED);
    expect(cases.decisionFacts).toHaveBeenCalledTimes(1);
    expect(cases.decisionFacts.mock.invocationCallOrder[0]).toBeLessThan(belo.caseDecision.mock.invocationCallOrder[0] ?? 0);
    const [, params] = db.unsafe.mock.calls[0] as [string, string[]];
    expect(params.slice(0, 4)).toEqual([releaseNoticeId(CASE), USER, 'MSG_CASE_RELEASED', '{"elapsed":192}']);
    expect(db.logNotice.mock.calls).toEqual([[CASE, 'MSG_CASE_RELEASED', true]]);
  });
  it('un fallo se reintenta una vez con el mismo id', async () => {
    db.unsafe.mockRejectedValueOnce(new Error('red'));
    expect(await decide('approved')).toEqual(RELEASED);
    expect(db.unsafe).toHaveBeenCalledTimes(2);
    expect(new Set(db.unsafe.mock.calls.map((c) => (c[1] as string[])[0]))).toEqual(new Set([releaseNoticeId(CASE)]));
    expect(db.logNotice.mock.calls).toEqual([[CASE, 'MSG_CASE_RELEASED', true]]);
  });
  it('si el primero sí entró pero no respondió, el repetido cuenta como enviado', async () => {
    db.unsafe.mockRejectedValueOnce(new Error('tiempo agotado')).mockResolvedValueOnce(DUPLICATE);
    expect(await decide('approved')).toEqual(RELEASED);
    expect(db.logNotice.mock.calls).toEqual([[CASE, 'MSG_CASE_RELEASED', true]]);
  });
  it('si falla dos veces queda registrado y la decisión se mantiene', async () => {
    db.unsafe.mockRejectedValue(new Error('red'));
    expect(await decide('approved')).toEqual(RELEASED);
    expect(db.unsafe).toHaveBeenCalledTimes(2);
    expect(db.logNotice.mock.calls).toEqual([[CASE, 'MSG_CASE_RELEASED', false]]);
  });
  it('ni sin secreto ni sin poder registrar se cae la respuesta', async () => {
    vi.stubEnv('NOTICE_HMAC_SECRET', '');
    db.logNotice.mockRejectedValue(new Error('red'));
    expect(await decide('approved')).toEqual(RELEASED);
    expect(db.unsafe).not.toHaveBeenCalled();
  });
  it('el id depende solo del caso y tiene forma de uuid', () => {
    expect(releaseNoticeId(CASE)).toBe(releaseNoticeId(CASE.toUpperCase()));
    expect(releaseNoticeId(CASE)).not.toBe(releaseNoticeId(HOLD));
  });
  it('ninguna otra decisión avisa de liberación', async () => {
    belo.caseDecision.mockResolvedValue({ hold_status: 'in_review' });
    expect(await decide('escalated')).toEqual([200, { case_status: 'escalated', hold_status: 'in_review' }]);
    expect(db.unsafe).not.toHaveBeenCalled();
    expect(db.logNotice).not.toHaveBeenCalled();
  });
});

describe('decisión', () => {
  it.each([['open', 'submitted'], ['open', 'more_info'], ['waiting_user', 'more_info'], ['escalated', 'in_review'], ['closed', 'released']])(
    'escalar en %s/%s es 409 y no llega a Belo',
    async (status, holdStatus) => {
      cases.decisionFacts.mockResolvedValue(facts({ status, holdStatus }));
      expect(await decide('escalated')).toEqual([409, { error: 'INVALID_STATE' }]);
      expect(belo.caseDecision).not.toHaveBeenCalled();
    },
  );
  it('código reusado 409; inválido 401; nada se avisa', async () => {
    belo.caseDecision.mockRejectedValueOnce(new BeloError('INVALID_STATE')).mockRejectedValueOnce(new BeloError('APPROVAL_REQUIRED'));
    expect((await decide('approved'))[0]).toBe(409);
    expect((await decide('approved'))[0]).toBe(401);
    expect(db.unsafe).not.toHaveBeenCalled();
  });
});
