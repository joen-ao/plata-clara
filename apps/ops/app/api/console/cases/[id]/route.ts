import { CaseDetailRes, CaseParams } from '@/lib/schemas';
import { requireAnalyst } from '@/lib/server/auth';
import { getCaseDetail } from '@/lib/server/cases';
import { handle, parse, reply } from '@/lib/server/http';

type Ctx = { params: Promise<{ id: string }> };

export const GET = (_req: Request, { params }: Ctx) =>
  handle(async () => {
    const { db } = await requireAnalyst();
    const { id } = parse(CaseParams, await params);
    return reply(CaseDetailRes, await getCaseDetail(db, id));
  });
