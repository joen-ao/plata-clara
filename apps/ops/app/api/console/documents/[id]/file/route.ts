import { NextResponse } from 'next/server';
import { CaseParams, DocumentUrlRes } from '@/lib/schemas';
import { requireAnalyst } from '@/lib/server/auth';
import { handle, parse, reply } from '@/lib/server/http';
import { signDocument } from '@/lib/server/views';

type Ctx = { params: Promise<{ id: string }> };

/** "Abrir archivo": firma en el clic y redirige. La URL de 60 s nunca está en la página. */
export const GET = (_req: Request, { params }: Ctx) =>
  handle(async () => {
    const { db } = await requireAnalyst();
    const { id } = parse(CaseParams, await params);
    return NextResponse.redirect(await signDocument(db, id), { status: 303, headers: { 'cache-control': 'no-store' } });
  });

/** Vista previa: la pide el visor al desplegarse. */
export const POST = (_req: Request, { params }: Ctx) =>
  handle(async () => {
    const { db } = await requireAnalyst();
    const { id } = parse(CaseParams, await params);
    return reply(DocumentUrlRes, { signed_url: await signDocument(db, id), expires_in_s: 60 });
  });
