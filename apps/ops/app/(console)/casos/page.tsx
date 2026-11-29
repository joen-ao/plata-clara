import type { Metadata } from 'next';
import { FilterTabs } from '@/components/ui';
import { COPY } from '@/lib/copy';
import { CaseFilter } from '@/lib/schemas';
import { requireAnalystPage } from '@/lib/server/auth';
import { listCases } from '@/lib/server/cases';
import { Inbox } from './inbox';

export const metadata: Metadata = { title: COPY.inbox.title };

export default async function CasesPage({ searchParams }: { searchParams: Promise<{ estado?: string | string[] }> }) {
  const { db } = await requireAnalystPage();
  const filter = CaseFilter.catch('open').parse((await searchParams).estado);
  const cases = await listCases(db, filter);
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="t-page">{COPY.inbox.title}</h1>
        <FilterTabs label={COPY.inbox.title} items={CaseFilter.options.map((f) => [f, COPY.inbox.filters[f]] as const)} current={filter} href={(f) => `/casos?estado=${f}`} />
      </div>
      <Inbox key={filter} filter={filter} initial={cases} />
    </>
  );
}
