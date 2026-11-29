import { mobile } from '@plata-clara/core';
import { uploadUrl } from '../../../../lib/mobile/documents';
import { mobileRoute, preflight } from '../../../../lib/mobile/handler';

export const POST = mobileRoute({ res: 'UploadUrlRes', body: mobile.UploadUrlReq, run: ({ user, body }) => uploadUrl(user, body) });
export const OPTIONS = preflight;
