import { listMovements } from '../../../lib/mobile/expediente';
import { mobileRoute, preflight } from '../../../lib/mobile/handler';

export const GET = mobileRoute({ res: 'MovementsRes', run: ({ user }) => listMovements(user) });
export const OPTIONS = preflight;
