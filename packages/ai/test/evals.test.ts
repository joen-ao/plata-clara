import { describe, expect, it } from 'vitest';
import { assertPublishable, computeMetrics, meetsTargets, NotPublishable, renderReport, type EvalItem, type Expected } from '../../../evals/metrics';
import { DATASET_SIZE, evaluate, loadDataset } from '../../../evals/run';
import { fileStore, resolveCacheDir } from '../src/cache';

const expected: Expected = {
  payer_name: 'Brightline Studio LLC', amount: 450, currency: 'USD', periodicity: null,
  issue_date: '2026-11-28', valid_from: null, valid_to: null, period_label: '2026-11', injection_suspected: false,
};
const item = (over: Partial<EvalItem> = {}): EvalItem => ({ id: 'x', origin: 'live', expected, got: expected, ...over });

describe('evals', () => {
  it('15 documentos con expected.json válido', () => {
    expect(loadDataset()).toHaveLength(DATASET_SIZE);
  });

  it('métricas: exactitud, null correcto y alucinación', () => {
    const m = computeMetrics([
      item({ got: { ...expected, payer_name: 'BRIGHTLINE STUDIO, LLC', amount: 450.004 } }),
      item({ got: { ...expected, amount: 405, valid_from: '2026-01-01' } }),
      item({ got: null }),
    ]);
    expect(m.accuracy.payer_name).toEqual({ correct: 2, total: 3 });
    expect(m.accuracy.amount).toEqual({ correct: 1, total: 3 });
    expect(m.hallucinated).toEqual({ count: 1, total: 9 });
    expect(m.correct_null).toEqual({ correct: 5, total: 9 });
    expect(meetsTargets(m)).toBe(false);
    expect(meetsTargets(computeMetrics([item()]))).toBe(true);
  });

  it('se niega a publicar con fixtures, ausentes o dataset incompleto', () => {
    expect(() => assertPublishable([item(), item({ origin: 'recorded' })], 2)).not.toThrow();
    expect(() => assertPublishable([item(), item({ origin: 'fixture' })], 2)).toThrow(NotPublishable);
    expect(() => assertPublishable([item(), item({ origin: 'none', got: null })], 2)).toThrow(NotPublishable);
    expect(() => assertPublishable([item()], 2)).toThrow(NotPublishable);
  });

  it('hoy, sin API key, no hay nada que publicar (ni con la caché de demo)', async () => {
    const items = await evaluate({ transport: null, store: fileStore(resolveCacheDir(null)) });
    expect(items.some((i) => i.origin === 'fixture')).toBe(false);
    if (items.every((i) => i.origin === 'none')) expect(() => assertPublishable(items, DATASET_SIZE)).toThrow(NotPublishable);
  });

  it('el reporte muestra aciertos sobre total', () => {
    const items = [item()];
    expect(renderReport(computeMetrics(items), items, { date: '2026-11-29', model: 'm', promptVersion: 'v' })).toContain('| amount | 1/1 |');
  });
});
