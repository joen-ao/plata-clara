import { extract } from '../../../../../lib/mobile/documents';
import { IdParams, mobileRoute, preflight } from '../../../../../lib/mobile/handler';

export const maxDuration = 60;
export const POST = mobileRoute({ res: 'ExtractRes', params: IdParams, run: ({ user, params }) => extract(user, params.id) });
export const OPTIONS = preflight;
