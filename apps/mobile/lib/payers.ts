import type { mobile } from '@plata-clara/core';
import type { z } from 'zod';

type Movement = z.infer<typeof mobile.MovementPublic>;

/** Solo se pregunta por plata que ya llegó; un pago en verificación tiene su propia tarjeta. */
export const payersToAsk = (movements: readonly Movement[], answered: readonly string[] | null): Movement[] =>
  answered === null ? [] : movements.filter((m) => m.direction === 'in' && m.status === 'available' && !m.payer_known && !answered.includes(m.id));
