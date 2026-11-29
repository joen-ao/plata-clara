import type { Metadata } from 'next';
import { FilterTabs } from '@/components/ui';
import { COPY } from '@/lib/copy';
import { ExpedienteFilter } from '@/lib/schemas';
import { requireAnalystPage } from '@/lib/server/auth';
import { listExpedientes, listPendingContacts } from '@/lib/server/expedientes';
import { PendingContacts } from './contacts';
import { Expedientes } from './expedientes';

export const metadata: Metadata = { title: COPY.files.title };

export default async function ExpedientesPage({ searchParams }: { searchParams: Promise<{ estado?: string | string[] }> }) {
  const { db } = await requireAnalystPage();
  const filter = ExpedienteFilter.catch('pending_review').parse((await searchParams).estado);
  const [list, contacts] = await Promise.all([listExpedientes(db, filter), filter === 'pending_review' ? listPendingContacts(db) : []]);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <h1 className="text-xl font-semibold tracking-tight">{COPY.files.title}</h1>
        <FilterTabs label={COPY.files.title} items={ExpedienteFilter.options.map((f) => [f, COPY.files.filters[f]] as const)} current={filter} href={(f) => `/expedientes?estado=${f}`} />
      </div>
      <Expedientes key={filter} filter={filter} initial={list} />
      {filter === 'pending_review' ? <PendingContacts initial={contacts} /> : null}
    </>
  );
}
