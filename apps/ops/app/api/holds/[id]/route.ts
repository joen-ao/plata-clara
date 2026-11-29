import { IdParams, mobileRoute, preflight } from '../../../../lib/mobile/handler';
import { holdDetail } from '../../../../lib/mobile/holds';

export const GET = mobileRoute({ res: 'HoldDetailRes', params: IdParams, run: ({ user, params }) => holdDetail(user, params.id) });
export const OPTIONS = preflight;
