import { mobile } from '@plata-clara/core';
import { createIncomeSource, listExpediente } from '../../../lib/mobile/expediente';
import { mobileRoute, preflight } from '../../../lib/mobile/handler';

export const GET = mobileRoute({ res: 'IncomeSourcesRes', run: ({ user }) => listExpediente(user) });
export const POST = mobileRoute({ res: 'IncomeSourceRes', body: mobile.IncomeSourceReq, run: ({ user, body }) => createIncomeSource(user, body) });
export const OPTIONS = preflight;
