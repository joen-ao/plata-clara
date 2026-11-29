import 'server-only';
import { z } from 'zod';
import {
  AccountCurrency, IncomeSourceStatus, IncomeType, Iso2, matchPayer, message, MovementDirection, MovementStatus, normalizeName, Periodicity, PersonName,
  TrustedContactStatus, Uuid, type mobile,
} from '@plata-clara/core';
import { aiFor } from './audit';
import { linkMovementSource } from './console-fns';
import { DbError, first, insertContact, rows, rpc } from './db';
import { badRequest, conflict, notFound } from './errors';
import type { MobileUser } from './session';

export async function declare(user: MobileUser, transcript: string): Promise<z.input<typeof mobile.DeclareRes>> {
  // La transcripción no se guarda aquí: solo si la persona confirma la fuente.
  const { declaration: d, message_id } = await aiFor(user.id, 'declaration').declareFamily({ transcript });
  const currency = AccountCurrency.safeParse(d.currency);
  return {
    declaration: {
      sender_name: d.sender_name,
      relationship: d.relationship,
      sender_country: d.sender_country,
      purpose: d.purpose,
      amount: d.amount,
      currency: currency.success ? currency.data : null,
      periodicity: d.periodicity,
    },
    ...(message_id ? { message_id } : {}),
  };
}

/** El catálogo solo muestra nombres "limpios"; se comprueba antes de guardar nada. */
function payerName(name: string): string {
  const clean = PersonName.safeParse(name.normalize('NFC').replace(/\s+/g, ' ').trim());
  if (!clean.success || normalizeName(clean.data) === '') throw badRequest();
  return clean.data;
}

const Created = z.object({ income_source_id: Uuid, trusted_contact_id: Uuid });
const Replaced = z.union([Created.extend({ ok: z.literal(true) }), z.object({ ok: z.literal(false), error: z.enum(['NOT_FOUND', 'INVALID_STATE']) })]);

/** Corrige una fuente propia que Belo devolvió. La base exige `needs_info` y la deja otra vez en revisión. */
async function replaceIncomeSource(user: MobileUser, id: string, p: Record<string, unknown>): Promise<z.output<typeof Created>> {
  const r = await rpc(user.db, 'replace_income_source', { p_source: id, p }, Replaced);
  if (!r.ok) throw r.error === 'NOT_FOUND' ? notFound() : conflict();
  return { income_source_id: r.income_source_id, trusted_contact_id: r.trusted_contact_id };
}

export async function createIncomeSource(user: MobileUser, b: z.output<typeof mobile.IncomeSourceReq>) {
  const payer_name = payerName(b.payer_name);
  const family = b.type === 'family';
  const p = {
    type: b.type,
    payer_name,
    name_normalized: normalizeName(payer_name),
    payer_country: b.payer_country,
    relationship: family ? (b.relationship ?? null) : null,
    purpose: family ? (b.purpose ?? null) : null,
    amount_expected: b.amount_expected ?? null,
    currency: b.currency,
    periodicity: b.periodicity,
    valid_from: b.valid_from ?? null,
    valid_to: b.valid_to ?? null,
    source_document_id: b.source_document_id ?? null,
    transcript: family ? (b.transcript ?? null) : null,
  };
  try {
    const created = b.replaces_id ? await replaceIncomeSource(user, b.replaces_id, p) : await rpc(user.db, 'create_income_source', { p }, Created);
    return { ...created, message: message('MSG_FILE_SAVED', { payer_name }) };
  } catch (e) {
    // RLS: el documento no es suyo (o no existe).
    if (e instanceof DbError && e.code === '42501') throw notFound();
    throw e;
  }
}

const SourceRow = z.object({
  id: Uuid, type: IncomeType, payer_name: z.string(), payer_country: Iso2.nullable(), amount_expected: z.number().nullable(),
  currency: AccountCurrency, periodicity: Periodicity, status: IncomeSourceStatus,
});
export type SourceRow = z.infer<typeof SourceRow>;
const ContactRow = z.object({ id: Uuid, name: z.string(), country: Iso2.nullable(), status: TrustedContactStatus });

export const incomeSources = async (user: MobileUser): Promise<SourceRow[]> =>
  rows(
    SourceRow,
    await user.db.from('income_sources').select('id, type, payer_name, payer_country, amount_expected, currency, periodicity, status')
      .eq('user_id', user.id).order('created_at').order('id').limit(200),
  );
export const contacts = async (user: MobileUser) =>
  rows(
    ContactRow,
    await user.db.from('trusted_contacts').select('id, name, country, status').eq('user_id', user.id).order('created_at').order('id').limit(500),
  );

export async function listExpediente(user: MobileUser): Promise<z.input<typeof mobile.IncomeSourcesRes>> {
  const [sources, list] = await Promise.all([incomeSources(user), contacts(user)]);
  return {
    sources: sources.map(({ currency, amount_expected, ...s }) => ({
      ...s,
      amount_expected: amount_expected === null ? null : { value: amount_expected, currency },
    })),
    contacts: list,
  };
}

const MovementRow = z.object({
  id: Uuid, direction: MovementDirection, amount: z.number(), currency: AccountCurrency, counterparty_name: z.string(),
  counterparty_country: Iso2.nullable(), status: MovementStatus, income_source_id: Uuid.nullable(), occurred_at: z.string(),
});
const MOVEMENT_COLUMNS = 'id, direction, amount, currency, counterparty_name, counterparty_country, status, income_source_id, occurred_at';

export async function listMovements(user: MobileUser): Promise<z.input<typeof mobile.MovementsRes>> {
  const [list, known] = await Promise.all([
    user.db.from('movements').select(MOVEMENT_COLUMNS).eq('user_id', user.id).order('occurred_at', { ascending: false }).order('id').limit(50),
    contacts(user),
  ]);
  return {
    movements: rows(MovementRow, list).map((m) => ({
      id: m.id,
      direction: m.direction,
      amount: { value: m.amount, currency: m.currency },
      counterparty_name: m.counterparty_name,
      status: m.status,
      occurred_at: m.occurred_at,
      // Lo que sale lo inició ella: no hay pagador que reconocer.
      payer_known: m.direction === 'out' || matchPayer(m.counterparty_name, known) !== null,
    })),
  };
}

/** "La conozco / No la conozco". Agregar un contacto no libera, no aprueba y no toca la retención. */
export async function contactFromMovement(user: MobileUser, b: z.output<typeof mobile.FromMovementReq>): Promise<z.input<typeof mobile.FromMovementRes>> {
  const m = first(MovementRow, await user.db.from('movements').select(MOVEMENT_COLUMNS).eq('user_id', user.id).eq('id', b.movement_id).eq('direction', 'in').limit(1));
  if (!m) throw notFound();
  if (!b.known) return { message: message('MSG_PAYER_UNKNOWN', {}) };
  const name = payerName(m.counterparty_name.trim().slice(0, 80));
  const [known, sources] = await Promise.all([contacts(user), b.income_source_id ? incomeSources(user) : []]);
  if (b.income_source_id && !sources.some((s) => s.id === b.income_source_id)) throw notFound();

  const normalized = normalizeName(name);
  let contactId = known.find((c) => normalizeName(c.name) === normalized)?.id;
  if (!contactId) {
    const { data, error } = await insertContact(user.db, {
      user_id: user.id, income_source_id: b.income_source_id, name, name_normalized: normalized, country: m.counterparty_country, origin: 'unexpected_payer',
    });
    if (error) throw new DbError(error.code);
    contactId = z.object({ id: Uuid }).parse(data).id;
  }
  if (b.income_source_id) await linkMovementSource(user.id, m.id, b.income_source_id);
  return { message: message('MSG_PAYER_ADDED', { payer_name: name }), trusted_contact_id: contactId };
}
