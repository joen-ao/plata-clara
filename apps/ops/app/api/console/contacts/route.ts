import { ContactListRes, ContactReviewReq, ContactReviewRes } from '@/lib/schemas';
import { requireAnalyst } from '@/lib/server/auth';
import { reviewTrustedContact } from '@/lib/server/console-db';
import { listPendingContacts } from '@/lib/server/expedientes';
import { handle, readBody, reply } from '@/lib/server/http';

export const GET = () =>
  handle(async () => {
    const { db } = await requireAnalyst();
    return reply(ContactListRes, { contacts: await listPendingContacts(db) });
  });

/** Lo acepta una persona, uno por uno. */
export const POST = (req: Request) =>
  handle(async () => {
    const analyst = await requireAnalyst();
    const { trusted_contact_id } = await readBody(req, ContactReviewReq);
    const { status } = await reviewTrustedContact(trusted_contact_id, analyst.id);
    return reply(ContactReviewRes, { status });
  });
