import { IdParams, mobileRouteWith, preflight } from '../../../../../lib/mobile/handler';
import { markRead } from '../../../../../lib/mobile/notices';

export const POST = mobileRouteWith({ res: null, name: 'NoticeRead', params: IdParams, run: ({ user, params }) => markRead(user, params.id) });
export const OPTIONS = preflight;
