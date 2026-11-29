/** `tsx evals/run.ts`: mide la extracción y publica en `evals/results/` solo si todo salió de un modelo. */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DocKind, IncomeExtraction } from '@plata-clara/core';
import { z } from 'zod';
import { EXTRACT } from '../packages/ai/src/extract';
import { createAi, loadAiConfig, type Transport } from '../packages/ai/src/index';
import type { CacheStore } from '../packages/ai/src/cache';
import { assertPublishable, computeMetrics, meetsTargets, NotPublishable, renderReport, type EvalItem } from './metrics';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const DATASET_SIZE = 15;

const DatasetItem = z
  .object({
    document: z.string().regex(/^[a-z]+\/[a-z0-9-]+\.pdf$/),
    kind: DocKind,
    expected: IncomeExtraction.pick({
      payer_name: true, amount: true, currency: true, periodicity: true, issue_date: true,
      valid_from: true, valid_to: true, period_label: true, injection_suspected: true,
    }),
  })
  .strict();

export const loadDataset = () =>
  readdirSync(path.join(ROOT, 'dataset'))
    .sort()
    .map((id) => ({
      id,
      ...DatasetItem.parse(JSON.parse(readFileSync(path.join(ROOT, 'dataset', id, 'expected.json'), 'utf8'))),
    }));

export async function evaluate(deps: { transport?: Transport | null; store?: CacheStore; model?: string } = {}): Promise<EvalItem[]> {
  const base = loadAiConfig();
  const ai = createAi({
    // demoSeed en false: las fixture ni siquiera se leen.
    config: { ...base, demoSeed: false, cacheMode: 'read', model: deps.model ?? base.model },
    audit: () => undefined,
    ...(deps.transport !== undefined ? { transport: deps.transport } : {}),
    ...(deps.store ? { store: deps.store } : {}),
  });
  const items: EvalItem[] = [];
  for (const { id, document, kind, expected } of loadDataset()) {
    const bytes = new Uint8Array(readFileSync(path.join(ROOT, '../synthetic', document)));
    const res = await ai.extractDocument({ bytes, mime: 'application/pdf', kind });
    // `invalid_output`/`refusal` sí son respuestas del modelo: cuentan como fallo, no se esconden.
    const answered = res.meta.reason === 'invalid_output' || res.meta.reason === 'refusal';
    items.push({ id, origin: answered ? 'live' : res.meta.origin, expected, got: res.extraction });
  }
  return items;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const model = loadAiConfig().model;
  const items = await evaluate();
  try {
    assertPublishable(items, DATASET_SIZE);
  } catch (error) {
    if (!(error instanceof NotPublishable)) throw error;
    console.error(error.message);
    process.exit(2);
  }
  const metrics = computeMetrics(items);
  const date = new Date().toISOString().slice(0, 10);
  const report = renderReport(metrics, items, { date, model: model ?? '', promptVersion: EXTRACT.promptVersion });
  mkdirSync(path.join(ROOT, 'results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'results', `${date}.md`), report);
  console.log(report);
  process.exit(meetsTargets(metrics) ? 0 : 1);
}
