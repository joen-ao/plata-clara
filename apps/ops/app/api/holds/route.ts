import { mobileRoute, preflight } from '../../../lib/mobile/handler';
import { listHolds } from '../../../lib/mobile/holds';

export const GET = mobileRoute({ res: 'HoldsRes', run: ({ user }) => listHolds(user) });
export const OPTIONS = preflight;
