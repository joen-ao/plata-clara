import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { COPY } from '@/lib/copy';
import { CaseParams } from '@/lib/schemas';
import { requireAnalystPage } from '@/lib/server/auth';
import { getCaseDetail } from '@/lib/server/cases';
import { HttpError } from '@/lib/server/http';
import { CaseView } from './case-view';

export const metadata: Metadata = { title: COPY.inbox.title };

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireAnalystPage();
  const p = CaseParams.safeParse(await params);
  if (!p.success) notFound();
  const detail = await getCaseDetail(db, p.data.id).catch((e: unknown) => {
    if (e instanceof HttpError && e.status === 404) return null;
    throw e;
  });
  if (!detail) notFound();
  return <CaseView initial={detail} />;
}
