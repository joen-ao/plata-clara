import { mobile } from '@plata-clara/core';
import { mobileRoute, preflight } from '../../../../lib/mobile/handler';
import { verify } from '../../../../lib/mobile/notices';

export const POST = mobileRoute({ res: 'VerifyRes', body: mobile.VerifyReq, run: ({ user, body }) => verify(user, body) });
export const OPTIONS = preflight;
