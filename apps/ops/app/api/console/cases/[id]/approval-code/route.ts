import { ApprovalCodeReq, ApprovalCodeRes, CaseParams } from '@/lib/schemas';
import { requireAnalyst } from '@/lib/server/auth';
import { assertDecidable, decisionFacts } from '@/lib/server/cases';
import { issueApprovalCode } from '@/lib/server/console-db';
import { isDemo, newApprovalCode } from '@/lib/server/demo';
import { handle, parse, readBody, reply } from '@/lib/server/http';

type Ctx = { params: Promise<{ id: string }> };

export const POST = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const analyst = await requireAnalyst();
    const { id } = parse(CaseParams, await params);
    const { action } = await readBody(req, ApprovalCodeReq);
    assertDecidable(await decisionFacts(analyst.db, id), action);
    const code = newApprovalCode();
    await issueApprovalCode(id, analyst.id, action, code);
    return reply(ApprovalCodeRes, {
      issued: true,
      delivery: 'analyst_device_mock',
      expires_in_s: 120,
      ...(isDemo() ? { demo_code: code } : {}),
    });
  });
