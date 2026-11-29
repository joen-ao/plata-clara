import { z } from 'zod';
import { AccountCurrency, Currency, Iso2, IsoDateTime, Uuid } from './common';
import { CaseDecision, HoldStatus, MovementDirection, MovementStatus, Rail } from './enums';
import { DocRequirement, HoldPublicView, PublicTimelineStep } from './holds';

/** Contratos de las tools `belo_*`. POR VERIFICAR contra el MCP real de Belo. */
export const Balance = z
  .object({ currency: AccountCurrency, available: z.number(), held: z.number() })
  .strict();

export const Tx = z
  .object({
    id: Uuid,
    direction: MovementDirection,
    amount: z.number(),
    currency: AccountCurrency,
    counterparty_name: z.string(),
    counterparty_country: Iso2.nullable(),
    rail: Rail,
    status: MovementStatus,
    occurred_at: IsoDateTime,
  })
  .strict();

export const Preview = z
  .object({
    preview_id: Uuid,
    rate: z.number().positive(),
    fee: z.number().nonnegative(),
    receive_amount: z.number().nonnegative(),
    expires_at: IsoDateTime,
    simulated: z.literal(true),
  })
  .strict();

const userRef = { user_ref: Uuid };

export const BeloToolSchemas = {
  belo_get_balances: {
    input: z.object({ ...userRef }).strict(),
    output: z.object({ balances: z.array(Balance) }).strict(),
  },
  belo_list_transactions: {
    input: z
      .object({
        ...userRef,
        from: IsoDateTime.optional(),
        to: IsoDateTime.optional(),
        limit: z.number().int().min(1).max(50).default(20),
      })
      .strict(),
    output: z.object({ transactions: z.array(Tx) }).strict(),
  },
  belo_get_transaction: {
    input: z.object({ ...userRef, transaction_id: Uuid }).strict(),
    output: Tx,
  },
  belo_preview_transfer: {
    input: z
      .object({
        ...userRef,
        from_currency: Currency,
        to_currency: Currency,
        amount: z.number().positive().max(100_000),
        destination: z.object({ country: Iso2 }).strict(),
      })
      .strict(),
    output: Preview,
  },
  belo_get_hold_status: {
    input: z.object({ ...userRef, transaction_id: Uuid }).strict(),
    output: HoldPublicView,
  },
  belo_submit_case_docs: {
    input: z
      .object({
        ...userRef,
        hold_id: Uuid,
        document_refs: z.array(Uuid).max(5),
        declaration_ref: Uuid.optional(),
      })
      .strict()
      .refine((r) => r.document_refs.length > 0 || r.declaration_ref !== undefined, {
        error: 'Falta documento o declaración',
      }),
    output: z.object({ case_id: Uuid, status: z.literal('submitted') }).strict(),
  },
  belo_case_decision: {
    input: z
      .object({
        case_id: Uuid,
        decision: CaseDecision,
        analyst_id: Uuid,
        approval_code: z.string().optional(),
        requested_doc: DocRequirement.optional(),
      })
      .strict()
      .refine((r) => (r.decision === 'more_info') === (r.requested_doc !== undefined), {
        error: 'requested_doc es obligatorio solo en more_info',
      }),
    output: z.object({ hold_status: HoldStatus }).strict(),
  },
  belo_get_case_timeline: {
    input: z.object({ ...userRef, hold_id: Uuid }).strict(),
    output: z.object({ steps: z.array(PublicTimelineStep) }).strict(),
  },
} as const;

export type BeloToolName = keyof typeof BeloToolSchemas;
export const BELO_TOOL_NAMES = Object.keys(BeloToolSchemas) as BeloToolName[];

export type BeloToolInput<T extends BeloToolName> = z.infer<(typeof BeloToolSchemas)[T]['input']>;
export type BeloToolRequest<T extends BeloToolName> = z.input<(typeof BeloToolSchemas)[T]['input']>;
export type BeloToolOutput<T extends BeloToolName> = z.infer<(typeof BeloToolSchemas)[T]['output']>;

export const BeloErrorCode = z.enum([
  'NOT_FOUND',
  'FORBIDDEN',
  'APPROVAL_REQUIRED',
  'INVALID_INPUT',
  'INVALID_STATE',
  'NOT_ENABLED',
  'INTERNAL',
]);
export type BeloErrorCode = z.infer<typeof BeloErrorCode>;

export class BeloError extends Error {
  constructor(
    readonly code: BeloErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = 'BeloError';
  }
}

export type Balance = z.infer<typeof Balance>;
export type Tx = z.infer<typeof Tx>;
export type Preview = z.infer<typeof Preview>;
