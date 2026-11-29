import { mobileRoute, preflight } from '../../../lib/mobile/handler';
import { listNotices } from '../../../lib/mobile/notices';

export const GET = mobileRoute({ res: 'NoticesRes', run: ({ user }) => listNotices(user) });
export const OPTIONS = preflight;
