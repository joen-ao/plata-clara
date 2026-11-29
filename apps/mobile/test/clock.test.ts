import { describe, expect, it } from 'vitest';
import { clockSteps, elapsedMinutes, holdElapsed, homeHolds, newlyReleased } from '../lib/clock';

const doc = { doc_id: 'DOC_INVOICE_PERIOD', fields: { period: '2026-11', payer_name: 'Brightline Studio LLC' } } as const;
const at = (h: number) => `2026-12-01T${String(h).padStart(2, '0')}:00:00.000Z`;
type Input = Parameters<typeof clockSteps>[0];
const hold = (v: Partial<Input>): Input => ({ status: 'awaiting_docs', missing_item: null, timeline: [], ...v });
const view = (v: Partial<Input>) => clockSteps(hold(v)).map((s) => `${s.key}:${s.state}`);

describe('reloj del caso', () => {
  it('sin documentos: tres pasos por venir y ningún "Falta X"', () => {
    expect(view({})).toEqual(['submitted:next', 'in_review:next', 'released:next']);
  });
  it('recibido y en revisión', () => {
    expect(view({ status: 'submitted', timeline: [{ step: 'submitted', at: at(1) }] })).toEqual(['submitted:now', 'in_review:next', 'released:next']);
    expect(view({ status: 'in_review', timeline: [{ step: 'submitted', at: at(1) }, { step: 'in_review', at: at(2) }] })).toEqual(['submitted:done', 'in_review:now', 'released:next']);
  });
  it('"Falta X" lleva su documento mientras falta y queda como hecho después', () => {
    const steps = clockSteps(hold({ status: 'more_info', missing_item: doc, timeline: [{ step: 'more_info', at: at(3) }] }));
    expect(steps[2]).toMatchObject({ key: 'more_info', state: 'now', label: { id: 'MSG_CASE_MISSING_ITEM', doc } });
    const later = clockSteps(hold({ status: 'in_review', timeline: [{ step: 'more_info', at: at(3) }] }));
    expect(later[2]).toMatchObject({ key: 'more_info', state: 'done', label: { id: 'UI_CLOCK_MORE_INFO' } });
  });
  it('liberado sin petición previa no pinta "Falta X"', () => {
    expect(view({ status: 'released', timeline: [{ step: 'released', at: at(4) }] })).toEqual(['submitted:done', 'in_review:done', 'released:done']);
  });
  it('rechazado es solo su etiqueta', () => {
    const last = clockSteps(hold({ status: 'rejected' })).at(-1);
    expect(last).toMatchObject({ key: 'rejected', label: { id: 'MSG_CASE_STEP_REJECTED' } });
  });
  it('usa la última hora de un paso repetido', () => {
    const steps = clockSteps(hold({ status: 'in_review', timeline: [{ step: 'submitted', at: at(5) }, { step: 'submitted', at: at(1) }] }));
    expect(steps[0]?.at).toBe(at(5));
  });
});

describe('tiempo transcurrido', () => {
  it('3 h 12 min, sin negativos', () => {
    expect(elapsedMinutes('2026-12-01T10:00:00Z', '2026-12-01T13:12:59Z')).toBe(192);
    expect(elapsedMinutes('2026-12-01T10:00:00Z', '2026-12-01T09:00:00Z')).toBe(0);
  });
  it('corre hasta que se cierra y ahí se detiene', () => {
    const base = { created_at: at(1), released_at: null, timeline: [], status: 'in_review' as const };
    expect(holdElapsed(base, Date.parse(at(3)))).toBe(120);
    expect(holdElapsed({ ...base, status: 'released', released_at: at(2) }, Date.parse(at(9)))).toBe(60);
    expect(holdElapsed({ ...base, status: 'rejected', timeline: [{ step: 'rejected', at: at(4) }] }, Date.parse(at(9)))).toBe(180);
  });
});

describe('inicio', () => {
  const h = (id: string, status: 'in_review' | 'released' | 'rejected', released_at: string | null = null) =>
    ({ id, movement_id: id, amount: { value: 450, currency: 'USD' as const }, public_category: 'HOLD_CAT_SOURCE_OF_FUNDS' as const, required_docs: [], status, missing_item: null, eta_minutes: 240, created_at: at(1), released_at });
  it('la tarjeta de liberada dura 24 h', () => {
    const list = [h('a', 'released', at(2)), h('b', 'in_review'), h('c', 'rejected')];
    expect(homeHolds(list, Date.parse('2026-12-01T20:00:00Z')).released.map((x) => x.id)).toEqual(['a']);
    expect(homeHolds(list, Date.parse('2026-12-02T03:00:00Z')).released).toEqual([]);
    expect(homeHolds(list, 0).active.map((x) => x.id)).toEqual(['b', 'c']);
  });
  it('solo vibra al pasar a liberado, no en la primera lectura', () => {
    const after = [h('a', 'released', at(2))];
    expect(newlyReleased(null, after)).toEqual([]);
    expect(newlyReleased(new Map([['a', 'in_review']]), after)).toEqual(['a']);
    expect(newlyReleased(new Map([['a', 'released']]), after)).toEqual([]);
    expect(newlyReleased(new Map(), after)).toEqual([]);
  });
});
