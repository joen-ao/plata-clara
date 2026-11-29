import { mobile } from '@plata-clara/core';
import { contactFromMovement } from '../../../../lib/mobile/expediente';
import { mobileRoute, preflight } from '../../../../lib/mobile/handler';

export const POST = mobileRoute({ res: 'FromMovementRes', body: mobile.FromMovementReq, run: ({ user, body }) => contactFromMovement(user, body) });
export const OPTIONS = preflight;
