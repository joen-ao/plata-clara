import { mobile } from '@plata-clara/core';
import { mobileRoute, preflight } from '../../../../lib/mobile/handler';
import { explain } from '../../../../lib/mobile/notices';

export const maxDuration = 15;
export const POST = mobileRoute({ res: 'ExplainRes', body: mobile.ExplainReq, run: ({ user, body }) => explain(user, body.explain_token) });
export const OPTIONS = preflight;
