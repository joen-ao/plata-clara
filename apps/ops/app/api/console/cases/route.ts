import { CaseFilter, CaseListRes } from '@/lib/schemas';
import { requireAnalyst } from '@/lib/server/auth';
import { listCases } from '@/lib/server/cases';
import { handle, parse, reply } from '@/lib/server/http';

export const GET = (req: Request) =>
  handle(async () => {
    const { db } = await requireAnalyst();
    const status = parse(CaseFilter, new URL(req.url).searchParams.get('status') ?? 'open');
    return reply(CaseListRes, { cases: await listCases(db, status) });
  });
