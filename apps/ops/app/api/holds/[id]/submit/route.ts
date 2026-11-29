import { mobile } from '@plata-clara/core';
import { IdParams, mobileRoute, preflight } from '../../../../../lib/mobile/handler';
import { submitHold } from '../../../../../lib/mobile/holds';

// El resumen para la consola se arma después de responder.
export const maxDuration = 60;
export const POST = mobileRoute({
  res: 'HoldSubmitRes',
  params: IdParams,
  body: mobile.HoldSubmitReq,
  run: ({ user, params, body }) => submitHold(user, params.id, body),
});
export const OPTIONS = preflight;
