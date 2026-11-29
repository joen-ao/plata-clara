import { RosQuery, RosReq, RosRes, RosStateRes } from '@/lib/schemas';
import { requireAnalyst } from '@/lib/server/auth';
import { readRos, writeRos } from '@/lib/server/compliance-db';
import { isDemo } from '@/lib/server/demo';
import { handle, HttpError, parse, readBody, reply } from '@/lib/server/http';

// Solo toca compliance.ros_status: ni holds, ni case_events, ni avisos.
const demoOnly = () => {
  if (!isDemo()) throw new HttpError(404, 'NOT_FOUND');
};

export const GET = (req: Request) =>
  handle(async () => {
    demoOnly();
    await requireAnalyst();
    const { case_id } = parse(RosQuery, { case_id: new URL(req.url).searchParams.get('case_id') });
    return reply(RosStateRes, { filed: await readRos(case_id) });
  });

export const POST = (req: Request) =>
  handle(async () => {
    demoOnly();
    const analyst = await requireAnalyst();
    const { case_id, filed } = await readBody(req, RosReq);
    await writeRos(case_id, filed, analyst.id);
    return reply(RosRes, { ok: true });
  });
