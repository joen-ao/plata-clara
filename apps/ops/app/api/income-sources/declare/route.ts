import { mobile } from '@plata-clara/core';
import { declare } from '../../../../lib/mobile/expediente';
import { mobileRoute, preflight } from '../../../../lib/mobile/handler';

export const maxDuration = 30;
export const POST = mobileRoute({ res: 'DeclareRes', body: mobile.DeclareReq, run: ({ user, body }) => declare(user, body.transcript) });
export const OPTIONS = preflight;
