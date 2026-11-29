import { mobile } from '@plata-clara/core';
import { mobileRoute, preflight } from '../../../../lib/mobile/handler';
import { confirmSavings } from '../../../../lib/mobile/money';

export const POST = mobileRoute({ res: 'SavingsConfirmRes', body: mobile.SavingsConfirmReq, run: ({ user, body }) => confirmSavings(user, body) });
export const OPTIONS = preflight;
