import { ExpedienteFilter, ExpedienteListRes, ExpedienteReviewReq, ExpedienteReviewRes } from '@/lib/schemas';
import { requireAnalyst } from '@/lib/server/auth';
import { reviewIncomeSource } from '@/lib/server/console-db';
import { listExpedientes } from '@/lib/server/expedientes';
import { handle, parse, readBody, reply } from '@/lib/server/http';

export const GET = (req: Request) =>
  handle(async () => {
    const { db } = await requireAnalyst();
    const status = parse(ExpedienteFilter, new URL(req.url).searchParams.get('status') ?? 'pending_review');
    return reply(ExpedienteListRes, { expedientes: await listExpedientes(db, status) });
  });

export const POST = (req: Request) =>
  handle(async () => {
    const analyst = await requireAnalyst();
    const body = await readBody(req, ExpedienteReviewReq);
    const { status } = await reviewIncomeSource(body.income_source_id, analyst.id, body.decision);
    return reply(ExpedienteReviewRes, { status });
  });
