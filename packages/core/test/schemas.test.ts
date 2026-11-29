import { describe, expect, it } from 'vitest';
import { BeloToolSchemas, HoldPublicView, parsePlatformEnv } from '../src';

const hold = {
  id: '00000000-0000-4000-8000-000000000001',
  movement_id: '00000000-0000-4000-8000-000000000002',
  amount: { value: 450, currency: 'USD' },
  public_category: 'HOLD_CAT_SOURCE_OF_FUNDS',
  required_docs: [
    { doc_id: 'DOC_INVOICE_PERIOD', fields: { period: '2026-11', payer_name: 'Brightline Studio LLC' } },
  ],
  status: 'awaiting_docs',
  missing_item: null,
  eta_minutes: 240,
  created_at: '2026-12-01T10:00:00Z',
  released_at: null,
};

describe('HoldPublicView', () => {
  it('acepta la vista pública', () => expect(HoldPublicView.parse(hold)).toEqual(hold));
  it.each(['risk_score', 'ros_status', 'flags', 'escalated', 'updated_at'])('rechaza %s', (k) => {
    expect(HoldPublicView.safeParse({ ...hold, [k]: 1 }).success).toBe(false);
  });
});

describe('belo_case_decision', () => {
  const base = {
    case_id: hold.id,
    analyst_id: hold.movement_id,
    approval_code: '123456',
  };
  const ok = (v: object) => BeloToolSchemas.belo_case_decision.input.safeParse({ ...base, ...v }).success;
  it('more_info exige requested_doc', () => {
    expect(ok({ decision: 'more_info' })).toBe(false);
    expect(ok({ decision: 'more_info', requested_doc: hold.required_docs[0] })).toBe(true);
  });
  it('las demás decisiones no lo admiten', () => {
    expect(ok({ decision: 'approved' })).toBe(true);
    expect(ok({ decision: 'rejected' })).toBe(true);
    expect(ok({ decision: 'approved', requested_doc: hold.required_docs[0] })).toBe(false);
  });
});

describe('PlatformEnv', () => {
  it('por defecto es mock', () => expect(parsePlatformEnv({}).BELO_ADAPTER).toBe('mock'));
  it('seed + live no arranca', () =>
    expect(() => parsePlatformEnv({ DEMO_MODE: 'seed', BELO_ADAPTER: 'live' })).toThrow());
  it('valor desconocido no arranca', () =>
    expect(() => parsePlatformEnv({ BELO_ADAPTER: 'real' })).toThrow());
});
