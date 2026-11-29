import { describe, expect, it } from 'vitest';
import { assertNoFreeText, MOBILE_RESPONSES, mobile } from '../src';

describe('contrato móvil', () => {
  it.each(Object.entries(MOBILE_RESPONSES))('%s no admite texto libre', (_n, schema) => {
    expect(() => assertNoFreeText(schema)).not.toThrow();
  });
  it.each(Object.entries(MOBILE_RESPONSES))('%s rechaza campos extra', (_n, schema) => {
    const r = schema.safeParse({ risk_score: 1, ros_status: 'filed' });
    expect(r.error?.issues.some((i) => i.code === 'unrecognized_keys')).toBe(true);
  });
  it('un status en el alta se ignora', () => {
    const r = mobile.IncomeSourceReq.parse({ type: 'client', payer_name: 'Brightline', payer_country: 'US', periodicity: 'monthly', status: 'accepted' });
    expect(r).not.toHaveProperty('status');
  });
  it('montos razonables en cada moneda', () => {
    const ok = (currency: string, amount_expected: number) => mobile.IncomeSourceReq.safeParse({ type: 'client', payer_name: 'Brightline', payer_country: 'US', periodicity: 'monthly', currency, amount_expected }).success;
    expect([ok('COP', 900_000), ok('USD', 450), ok('USD', 900_000)]).toEqual([true, true, false]);
  });
  it('mover plata exige confirmación explícita', () => {
    const id = '00000000-0000-4000-8000-000000000001';
    expect(mobile.SavingsConfirmReq.safeParse({ suggestion_id: id, accept: true }).success).toBe(false);
    expect(mobile.RemittanceConfirmReq.safeParse({ preview_id: id, user_confirmed: false, device_auth: 'pin' }).success).toBe(false);
  });
});
