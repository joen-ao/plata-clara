import type { CaseStatus, HoldStatus } from '@plata-clara/core';

/** Misma regla en pantalla, API y base: escalar exige caso abierto y retención en revisión. */
export const canEscalate = (status: CaseStatus, hold: HoldStatus) => status === 'open' && hold === 'in_review';
