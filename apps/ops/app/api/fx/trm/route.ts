import { FxTrmRes, trm } from '../../../../lib/mobile/fx';
import { mobileRouteWith, preflight } from '../../../../lib/mobile/handler';

export const GET = mobileRouteWith({ res: FxTrmRes, name: 'FxTrmRes', run: ({ user }) => trm(user.db) });
export const OPTIONS = preflight;
