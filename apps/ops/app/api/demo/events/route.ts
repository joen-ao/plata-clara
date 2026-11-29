import { DemoEventReq, DemoEventRes } from '@/lib/schemas';
import { runDemoEvent } from '@/lib/server/demo-events';
import { demoCaller } from '@/lib/server/demo-gate';
import { demoPreflight, demoRoute } from '@/lib/server/demo-http';
import { readBody, reply } from '@/lib/server/http';

export const POST = (req: Request) =>
  demoRoute(req, async () => {
    const caller = await demoCaller(req);
    const event = await readBody(req, DemoEventReq, { cookie: caller.cookie });
    return reply(DemoEventRes, { ok: true, event_id: await runDemoEvent(event, caller) });
  });
export const OPTIONS = demoPreflight;
