import { mobile } from '@plata-clara/core';
import { IdParams, mobileRoute, preflight } from '../../../../../lib/mobile/handler';
import { checkHoldDocument } from '../../../../../lib/mobile/holds';

export const POST = mobileRoute({
  res: 'HoldDocumentRes',
  params: IdParams,
  body: mobile.HoldDocumentReq,
  run: ({ user, params, body }) => checkHoldDocument(user, params.id, body.document_id),
});
export const OPTIONS = preflight;
