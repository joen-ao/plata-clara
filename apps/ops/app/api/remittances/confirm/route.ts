import { mobile } from '@plata-clara/core';
import { mobileRoute, preflight } from '../../../../lib/mobile/handler';
import { confirmRemittance } from '../../../../lib/mobile/money';

export const POST = mobileRoute({ res: 'RemittanceConfirmRes', body: mobile.RemittanceConfirmReq, run: ({ user, body }) => confirmRemittance(user, body) });
export const OPTIONS = preflight;
