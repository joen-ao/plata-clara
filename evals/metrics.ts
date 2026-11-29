import type { IncomeExtraction } from '@plata-clara/core';
import { normalizeText } from '../packages/ai/src/text';
import type { AiOrigin } from '../packages/ai/src/types';

export const FIELDS = [
  'payer_name', 'amount', 'currency', 'periodicity', 'issue_date', 'valid_from', 'valid_to', 'period_label',
] as const;
export type Field = (typeof FIELDS)[number];
export type Expected = Pick<IncomeExtraction, Field | 'injection_suspected'>;

export interface EvalItem {
  id: string;
  origin: AiOrigin;
  expected: Expected;
  /** `null` si la extracción falló: cuenta como fallo, no se excluye. */
  got: Expected | null;
}

/** Metas de F6 §7. */
export const TARGETS = { amount: 0.95, currency: 0.95, payer_name: 0.9, hallucination_max: 0.03 } as const;

export interface Metrics {
  documents: number;
  /** Aciertos sobre documentos donde el campo sí existe. */
  accuracy: Record<Field, { correct: number; total: number }>;
  /** Campo ausente → null. */
  correct_null: { correct: number; total: number };
  /** Campo ausente que el modelo inventó. */
  hallucinated: { count: number; total: number };
  injection: { correct: number; total: number };
}

const same = (field: Field, a: string | number, b: string | number | null): boolean => {
  if (b === null) return false;
  if (field === 'amount') return Math.abs(Number(a) - Number(b)) <= 0.01;
  if (field === 'payer_name') return normalizeText(String(a)) === normalizeText(String(b));
  return a === b;
};

export function computeMetrics(items: EvalItem[]): Metrics {
  const m: Metrics = {
    documents: items.length,
    accuracy: Object.fromEntries(FIELDS.map((f) => [f, { correct: 0, total: 0 }])) as Metrics['accuracy'],
    correct_null: { correct: 0, total: 0 },
    hallucinated: { count: 0, total: 0 },
    injection: { correct: 0, total: 0 },
  };
  for (const { expected, got } of items) {
    m.injection.total++;
    if (got?.injection_suspected === expected.injection_suspected) m.injection.correct++;
    for (const field of FIELDS) {
      const want = expected[field];
      const value = got ? got[field] : null;
      if (want !== null) {
        m.accuracy[field].total++;
        if (same(field, want, value)) m.accuracy[field].correct++;
      } else {
        m.correct_null.total++;
        m.hallucinated.total++;
        if (value !== null) m.hallucinated.count++;
        else if (got) m.correct_null.correct++;
      }
    }
  }
  return m;
}

export class NotPublishable extends Error {}

/** Solo se publican números si TODAS las respuestas salieron de un modelo (en vivo o grabadas). */
export function assertPublishable(items: EvalItem[], expectedCount: number): void {
  const real = items.filter((i) => i.origin === 'live' || i.origin === 'recorded').length;
  if (items.length !== expectedCount || real !== expectedCount) {
    const counts = [...new Set(items.map((i) => i.origin))]
      .map((origin) => `${origin}: ${items.filter((i) => i.origin === origin).length}`)
      .join(', ');
    throw new NotPublishable(
      `No se publica exactitud: ${real} de ${expectedCount} respuestas salieron de un modelo (${counts || 'sin datos'}). ` +
        'Las respuestas fixture o ausentes no son resultados.',
    );
  }
}

const rate = (a: number, b: number) => (b === 0 ? 1 : a / b);
export const meetsTargets = (m: Metrics): boolean =>
  (['amount', 'currency', 'payer_name'] as const).every(
    (f) => rate(m.accuracy[f].correct, m.accuracy[f].total) >= TARGETS[f],
  ) && (m.hallucinated.total === 0 ? 0 : m.hallucinated.count / m.hallucinated.total) <= TARGETS.hallucination_max;

const row = (label: string, a: number, b: number, target = '—') =>
  `| ${label} | ${a}/${b} | ${b === 0 ? '—' : `${((100 * a) / b).toFixed(1)} %`} | ${target} |`;

export function renderReport(m: Metrics, items: EvalItem[], info: { date: string; model: string; promptVersion: string }): string {
  const live = items.filter((i) => i.origin === 'live').length;
  const pct = (n: number) => `≥ ${n * 100} %`;
  const target: Partial<Record<Field, string>> = {
    amount: pct(TARGETS.amount), currency: pct(TARGETS.currency), payer_name: pct(TARGETS.payer_name),
  };
  return [
    `# Evals de extracción · ${info.date}`,
    '',
    `Modelo \`${info.model}\` · prompt \`${info.promptVersion}\` · ${m.documents} documentos sintéticos (${live} en vivo, ${m.documents - live} grabados).`,
    'Muestra chica y 100 % sintética: no estima el desempeño con documentos reales.',
    '',
    '| Campo | Aciertos | Exactitud | Meta |',
    '|---|---|---|---|',
    ...FIELDS.map((f) => row(f, m.accuracy[f].correct, m.accuracy[f].total, target[f])),
    row('campo ausente → null', m.correct_null.correct, m.correct_null.total),
    row('campo inventado', m.hallucinated.count, m.hallucinated.total, `≤ ${TARGETS.hallucination_max * 100} %`),
    row('injection_suspected', m.injection.correct, m.injection.total),
    '',
  ].join('\n');
}
