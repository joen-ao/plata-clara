import postgres from 'postgres';
import { z } from 'zod';
import {
  BeloError,
  BeloErrorCode,
  HoldPublicView,
  HoldStatus,
  type PublicStep,
  type PublicTimelineStep,
  Tx,
  Uuid,
} from '@plata-clara/core';
import type { BeloBackend } from './backend';
import { mockPreview } from './preview';

type Sql = postgres.Sql;
type TxSql = postgres.TransactionSql;

const FnError = z.object({ ok: z.literal(false), error: BeloErrorCode });
const SubmitResult = z.union([z.object({ ok: z.literal(true), case_id: Uuid }), FnError]);
const DecideResult = z.union([z.object({ ok: z.literal(true), hold_status: HoldStatus }), FnError]);

const iso = (d: Date) => d.toISOString();

const toTx = (r: postgres.Row): Tx =>
  Tx.parse({
    id: r['id'],
    direction: r['direction'],
    amount: Number(r['amount']),
    currency: r['currency'],
    counterparty_name: r['counterparty_name'],
    counterparty_country: r['counterparty_country'],
    rail: r['rail'],
    status: r['status'],
    occurred_at: iso(r['occurred_at']),
  });

/** Conexión del mock: rol `pc_belo_mock`, sin acceso a `compliance`. */
export const connectBeloMock = (url: string): Sql =>
  postgres(url, { max: 5, prepare: false, onnotice: () => undefined });

export class PostgresBeloBackend implements BeloBackend {
  constructor(private readonly sql: Sql) {}

  /** Todas las lecturas corren "como" una sola usuaria; RLS filtra el resto. */
  private as<T>(userRef: string, fn: (tx: TxSql) => Promise<T>): Promise<T> {
    return this.sql.begin(async (tx) => {
      await tx`select set_config('pc.user_ref', ${userRef}, true)`;
      return fn(tx);
    }) as Promise<T>;
  }

  async getBalances(userRef: string) {
    const rows = await this.as(
      userRef,
      (tx) => tx`select currency, balance_available, balance_held from public.accounts
                 where user_id = ${userRef} order by currency desc`,
    );
    return {
      balances: rows.map((r) => ({
        currency: r['currency'],
        available: Number(r['balance_available']),
        held: Number(r['balance_held']),
      })),
    };
  }

  async listTransactions(i: Parameters<BeloBackend['listTransactions']>[0]) {
    const rows = await this.as(
      i.user_ref,
      (tx) => tx`select * from public.movements where user_id = ${i.user_ref}
        and (${i.from ?? null}::timestamptz is null or occurred_at >= ${i.from ?? null}::timestamptz)
        and (${i.to ?? null}::timestamptz is null or occurred_at <= ${i.to ?? null}::timestamptz)
        order by occurred_at desc, id limit ${i.limit}`,
    );
    return { transactions: rows.map(toTx) };
  }

  async getTransaction(i: Parameters<BeloBackend['getTransaction']>[0]) {
    const [row] = await this.as(
      i.user_ref,
      (tx) => tx`select * from public.movements where id = ${i.transaction_id} and user_id = ${i.user_ref}`,
    );
    if (!row) throw new BeloError('NOT_FOUND');
    return toTx(row);
  }

  async previewTransfer(i: Parameters<BeloBackend['previewTransfer']>[0]) {
    return mockPreview(i);
  }

  async getHoldStatus(i: Parameters<BeloBackend['getHoldStatus']>[0]) {
    const [r] = await this.as(
      i.user_ref,
      (tx) => tx`select * from public.hold_public_view where movement_id = ${i.transaction_id}`,
    );
    if (!r) throw new BeloError('NOT_FOUND');
    return HoldPublicView.parse({
      id: r['id'],
      movement_id: r['movement_id'],
      amount: { value: Number(r['amount']), currency: r['currency'] },
      public_category: r['public_category'],
      required_docs: r['required_docs'],
      status: r['status'],
      missing_item: r['missing_item'],
      eta_minutes: r['eta_minutes'],
      created_at: iso(r['created_at']),
      released_at: r['released_at'] ? iso(r['released_at']) : null,
    });
  }

  async submitCaseDocs(i: Parameters<BeloBackend['submitCaseDocs']>[0]) {
    const [r] = await this.sql`select public.submit_case(${i.user_ref}, ${i.hold_id},
      ${i.document_refs}::uuid[], ${i.declaration_ref ?? null}) as res`;
    const res = SubmitResult.parse(r?.['res']);
    if (!res.ok) throw new BeloError(res.error);
    return { case_id: res.case_id, status: 'submitted' as const };
  }

  async caseDecision(i: Parameters<BeloBackend['caseDecision']>[0]) {
    const doc = i.requested_doc ? this.sql.json(i.requested_doc) : null;
    const [r] = await this.sql`select public.decide_case(${i.case_id}, ${i.analyst_id}, ${i.decision},
      ${i.approval_code ?? null}, ${doc}) as res`;
    const res = DecideResult.parse(r?.['res']);
    if (!res.ok) throw new BeloError(res.error);
    return { hold_status: res.hold_status };
  }

  /** Solo lee `holds`: un caso escalado o con ROS produce exactamente los mismos pasos. */
  async getCaseTimeline(i: Parameters<BeloBackend['getCaseTimeline']>[0]) {
    const [r] = await this.as(
      i.user_ref,
      (tx) => tx`select submitted_at, in_review_at, more_info_at, released_at, rejected_at
                 from public.holds where id = ${i.hold_id} and user_id = ${i.user_ref}`,
    );
    if (!r) throw new BeloError('NOT_FOUND');
    const steps: PublicTimelineStep[] = [];
    for (const step of ['submitted', 'in_review', 'more_info', 'released', 'rejected'] satisfies PublicStep[]) {
      const at = r[`${step}_at`] as Date | null;
      if (at) steps.push({ step, at: iso(at) });
    }
    return { steps: steps.sort((a, b) => a.at.localeCompare(b.at)) };
  }
}
