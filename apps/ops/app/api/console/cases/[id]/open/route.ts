import { z } from 'zod';
import { CaseParams, OpenCaseRes } from '@/lib/schemas';
import { requireAnalyst } from '@/lib/server/auth';
import { openCase } from '@/lib/server/console-db';
import { handle, parse, readBody, reply } from '@/lib/server/http';

type Ctx = { params: Promise<{ id: string }> };

/** POST y no GET: abrir cambia el estado (submitted → in_review) y no debe dispararlo una precarga. */
export const POST = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const analyst = await requireAnalyst();
    const { id } = parse(CaseParams, await params);
    await readBody(req, z.object({}).strict());
    const { opened } = await openCase(id, analyst.id);
    return reply(OpenCaseRes, { opened });
  });
