import { mobileRoute, preflight } from '../../../../lib/mobile/handler';
import { moneySummary } from '../../../../lib/mobile/money';

export const GET = mobileRoute({ res: 'MoneySummaryRes', run: ({ user }) => moneySummary(user) });
export const OPTIONS = preflight;
