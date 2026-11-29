import type { CatalogId, DocRequirement, HoldStatus, mobile } from '@plata-clara/core';
import { HOLD_STATUS_MESSAGE } from '@plata-clara/core';
import type { z } from 'zod';

type HoldDetail = z.infer<typeof mobile.HoldDetailRes>;
type HoldPublic = z.infer<typeof mobile.HoldsRes>['holds'][number];
type StepKey = HoldDetail['timeline'][number]['step'];

export interface ClockStep {
  key: StepKey;
  state: 'done' | 'now' | 'next';
  label: { id: Exclude<CatalogId, 'MSG_CASE_MISSING_ITEM'> } | { id: 'MSG_CASE_MISSING_ITEM'; doc: DocRequirement };
  at: string | null;
}

const RANK: Record<HoldStatus, number> = { awaiting_docs: 0, submitted: 1, in_review: 2, more_info: 3, released: 4, rejected: 4 };

/** Recibido → En revisión → (Falta X, solo si ocurrió) → Liberado. Depende solo del estado público. */
export const clockSteps = (hold: Pick<HoldDetail, 'status' | 'missing_item' | 'timeline'>): ClockStep[] => {
  const at = (key: StepKey): string | null =>
    hold.timeline.filter((s) => s.step === key).reduce<string | null>((max, s) => (max === null || Date.parse(s.at) > Date.parse(max) ? s.at : max), null);
  const keys: StepKey[] = ['submitted', 'in_review'];
  if (hold.status === 'more_info' || at('more_info') !== null) keys.push('more_info');
  keys.push(hold.status === 'rejected' ? 'rejected' : 'released');

  return keys.map((key): ClockStep => {
    const closed = key === hold.status && (key === 'released' || key === 'rejected');
    const state = closed ? 'done' : key === hold.status ? 'now' : RANK[key] < RANK[hold.status] || (key === 'more_info' && hold.status !== 'awaiting_docs') ? 'done' : 'next';
    const label: ClockStep['label'] =
      key === 'more_info'
        ? hold.missing_item !== null && hold.status === 'more_info'
          ? { id: 'MSG_CASE_MISSING_ITEM', doc: hold.missing_item }
          : { id: 'UI_CLOCK_MORE_INFO' }
        : { id: HOLD_STATUS_MESSAGE[key] };
    return { key, state, label, at: state === 'next' ? null : at(key) };
  });
};

export const isClosed = (status: HoldStatus): boolean => status === 'released' || status === 'rejected';

/** Minutos enteros entre dos instantes; nunca negativos aunque el reloj del celular vaya atrasado. */
export const elapsedMinutes = (from: string, to: string | number): number => {
  const end = typeof to === 'number' ? to : Date.parse(to);
  return Math.min(525_600, Math.max(0, Math.floor((end - Date.parse(from)) / 60_000)));
};

/** El contador corre desde que se creó el caso y se detiene al cerrarse. */
export const holdElapsed = (hold: Pick<HoldDetail, 'status' | 'created_at' | 'released_at' | 'timeline'>, now: number): number => {
  const rejectedAt = hold.status === 'rejected' ? hold.timeline.find((s) => s.step === 'rejected')?.at : undefined;
  return elapsedMinutes(hold.created_at, hold.released_at ?? rejectedAt ?? now);
};

const DAY = 24 * 60 * 60 * 1000;
export interface HomeHolds {
  active: HoldPublic[];
  released: HoldPublic[];
}
/** Inicio: retenciones sin liberar y, por 24 h, las liberadas. */
export const homeHolds = (holds: readonly HoldPublic[], now: number): HomeHolds => ({
  active: holds.filter((h) => h.status !== 'released'),
  released: holds.filter((h) => h.status === 'released' && h.released_at !== null && now - Date.parse(h.released_at) < DAY),
});

/** Retenciones que pasaron a liberadas entre dos lecturas de la API. */
export const newlyReleased = (before: ReadonlyMap<string, HoldStatus> | null, after: readonly Pick<HoldPublic, 'id' | 'status'>[]): string[] =>
  before === null ? [] : after.filter((h) => h.status === 'released' && before.has(h.id) && before.get(h.id) !== 'released').map((h) => h.id);
