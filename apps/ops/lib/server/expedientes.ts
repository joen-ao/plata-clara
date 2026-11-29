import 'server-only';
import { z } from 'zod';
import { IncomeSourceStatus, TrustedContactStatus } from '@plata-clara/core';
import type { ContactRow, ExpedienteFilter, ExpedienteRow } from '../schemas';
import type { Supabase } from './supabase';
import { DOC_COLUMNS, DocRow, rows, SOURCE_COLUMNS, SourceRow, toDocumentView, toSourceView } from './views';

const Row = SourceRow.extend({
  users: z.object({ demo_alias: z.string() }),
  trusted_contacts: z.array(z.object({ name: z.string(), country: z.string().nullable(), status: TrustedContactStatus })),
});

export async function listExpedientes(db: Supabase, filter: ExpedienteFilter): Promise<ExpedienteRow[]> {
  const list = rows(
    Row,
    await db
      .from('income_sources')
      .select(`${SOURCE_COLUMNS}, users!income_sources_user_id_fkey(demo_alias), trusted_contacts(name, country, status)`)
      .eq('status', filter)
      .order('created_at')
      .limit(100),
  );
  const ids = list.flatMap((s) => (s.source_document_id ? [s.source_document_id] : []));
  const docs = ids.length > 0 ? rows(DocRow, await db.from('documents').select(DOC_COLUMNS).in('id', ids)) : [];
  const byId = new Map(docs.map((d) => [d.id, toDocumentView(d)]));
  return list.map(({ users, trusted_contacts, ...s }) => ({
    source: toSourceView(s),
    user_alias: users.demo_alias,
    document: s.source_document_id ? (byId.get(s.source_document_id) ?? null) : null,
    contacts: trusted_contacts,
  }));
}

const Contact = z.object({
  id: z.string(),
  name: z.string(),
  country: z.string().nullable(),
  origin: z.enum(['file', 'unexpected_payer']),
  created_at: z.string(),
  users: z.object({ demo_alias: z.string() }),
  income_sources: z.object({ payer_name: z.string(), status: IncomeSourceStatus }).nullable(),
});

/** Los de una fuente todavía sin aceptar se revisan con ella y no salen aquí. */
export async function listPendingContacts(db: Supabase): Promise<ContactRow[]> {
  const list = rows(
    Contact,
    await db
      .from('trusted_contacts')
      .select('id, name, country, origin, created_at, users!trusted_contacts_user_id_fkey(demo_alias), income_sources(payer_name, status)')
      .eq('status', 'pending_review')
      .order('created_at')
      .limit(200),
  );
  return list
    .filter((c) => c.income_sources === null || c.income_sources.status === 'accepted')
    .map(({ users, income_sources, ...c }) => ({ ...c, user_alias: users.demo_alias, source_payer: income_sources?.payer_name ?? null }));
}
