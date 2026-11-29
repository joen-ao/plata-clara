import { DemoStatusRes } from '@/lib/schemas';
import { aiStats } from '@/lib/server/console-db';
import { demoCaller } from '@/lib/server/demo-gate';
import { demoPreflight, demoRoute } from '@/lib/server/demo-http';
import { reply } from '@/lib/server/http';

export const GET = (req: Request) =>
  demoRoute(req, async () => {
    await demoCaller(req);
    return reply(DemoStatusRes, await aiStats());
  });
export const OPTIONS = demoPreflight;
