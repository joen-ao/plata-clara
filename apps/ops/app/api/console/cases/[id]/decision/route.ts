import { isAllowedDoc } from '@/lib/doc-options';
import { CaseParams, DecisionReq, DecisionRes } from '@/lib/schemas';
import { requireAnalyst } from '@/lib/server/auth';
import { beloPort } from '@/lib/server/belo';
import { assertDecidable, decisionFacts, elapsedMinutes, STATUS_AFTER } from '@/lib/server/cases';
import { handle, HttpError, parse, readBody, reply } from '@/lib/server/http';
import { noticeReleased } from '@/lib/server/notices';

type Ctx = { params: Promise<{ id: string }> };

export const POST = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const analyst = await requireAnalyst();
    const { id } = parse(CaseParams, await params);
    const body = await readBody(req, DecisionReq);
    const facts = await decisionFacts(analyst.db, id);
    assertDecidable(facts, body.decision);
    // Solo documentos de la lista fija por tipo de ingreso; nada de texto libre hacia la usuaria.
    if (body.requested_doc && !isAllowedDoc(body.requested_doc, facts.doc_options)) throw new HttpError(400, 'INVALID_INPUT');

    const { hold_status } = await beloPort().caseDecision(
      { kind: 'analyst', analystId: analyst.id },
      {
        case_id: id,
        decision: body.decision,
        approval_code: body.approval_code,
        ...(body.requested_doc ? { requested_doc: body.requested_doc } : {}),
      },
    );
    // Ya se decidió: de aquí en adelante nada puede fallar la respuesta.
    if (body.decision === 'approved') {
      await noticeReleased({ caseId: id, holdId: facts.holdId, userId: facts.userId, elapsedMinutes: elapsedMinutes(facts.holdCreatedAt, null) });
    }
    return reply(DecisionRes, { case_status: STATUS_AFTER[body.decision], hold_status });
  });
