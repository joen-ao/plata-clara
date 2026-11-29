import { mobile } from '@plata-clara/core';
import { mobileRoute, preflight } from '../../../../lib/mobile/handler';
import { previewRemittance } from '../../../../lib/mobile/money';

export const POST = mobileRoute({ res: 'RemittancePreviewRes', body: mobile.RemittancePreviewReq, run: ({ user, body }) => previewRemittance(user, body) });
export const OPTIONS = preflight;
