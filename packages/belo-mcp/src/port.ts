import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { z } from 'zod';
import {
  BeloError,
  BeloErrorCode,
  BeloToolSchemas,
  parsePlatformEnv,
  type Balance,
  type BeloToolName,
  type BeloToolOutput,
  type BeloToolRequest,
  type HoldPublicView,
  type HoldStatus,
  type Preview,
  type PublicTimelineStep,
  type Tx,
} from '@plata-clara/core';
import type { BeloBackend } from './backend';
import type { AnalystCtx, CallerCtx } from './context';
import { createBeloMcpServer } from './server';

type Req<T extends BeloToolName> = Omit<BeloToolRequest<T>, 'user_ref'>;

export interface BeloPort {
  getBalances(userRef: string): Promise<Balance[]>;
  listTransactions(userRef: string, q?: Req<'belo_list_transactions'>): Promise<Tx[]>;
  getTransaction(userRef: string, id: string): Promise<Tx>;
  previewTransfer(userRef: string, req: Req<'belo_preview_transfer'>): Promise<Preview>;
  getHoldStatus(userRef: string, txId: string): Promise<HoldPublicView>;
  submitCaseDocs(
    userRef: string,
    req: Req<'belo_submit_case_docs'>,
  ): Promise<BeloToolOutput<'belo_submit_case_docs'>>;
  caseDecision(
    analyst: AnalystCtx,
    req: Omit<BeloToolRequest<'belo_case_decision'>, 'analyst_id'>,
  ): Promise<{ hold_status: HoldStatus }>;
  getCaseTimeline(userRef: string, holdId: string): Promise<PublicTimelineStep[]>;
}

const ErrorPayload = z.object({ code: BeloErrorCode });
const TextContent = z.object({ content: z.array(z.object({ type: z.literal('text'), text: z.string() })).min(1) });

async function callTool<T extends BeloToolName>(
  backend: BeloBackend,
  ctx: CallerCtx,
  name: T,
  args: BeloToolRequest<T>,
): Promise<BeloToolOutput<T>> {
  const server = createBeloMcpServer(backend, ctx);
  const client = new Client({ name: 'plata-clara', version: '0.1.0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  try {
    const res = await client.callTool({ name, arguments: args as Record<string, unknown> });
    const [first] = TextContent.parse(res).content;
    const payload: unknown = JSON.parse(first?.text ?? 'null');
    if (res.isError) throw new BeloError(ErrorPayload.parse(payload).code);
    return BeloToolSchemas[name].output.parse(payload) as BeloToolOutput<T>;
  } finally {
    await client.close();
    await server.close();
  }
}

/** Habla con el servidor MCP mock en proceso. */
export class MockBeloAdapter implements BeloPort {
  constructor(private readonly backend: BeloBackend) {}

  private user<T extends BeloToolName>(userRef: string, name: T, args: BeloToolRequest<T>) {
    return callTool(this.backend, { kind: 'user', userRef }, name, args);
  }
  async getBalances(user_ref: string) {
    return (await this.user(user_ref, 'belo_get_balances', { user_ref })).balances;
  }
  async listTransactions(user_ref: string, q: Req<'belo_list_transactions'> = {}) {
    return (await this.user(user_ref, 'belo_list_transactions', { ...q, user_ref })).transactions;
  }
  getTransaction(user_ref: string, transaction_id: string) {
    return this.user(user_ref, 'belo_get_transaction', { user_ref, transaction_id });
  }
  previewTransfer(user_ref: string, req: Req<'belo_preview_transfer'>) {
    return this.user(user_ref, 'belo_preview_transfer', { ...req, user_ref });
  }
  getHoldStatus(user_ref: string, transaction_id: string) {
    return this.user(user_ref, 'belo_get_hold_status', { user_ref, transaction_id });
  }
  submitCaseDocs(user_ref: string, req: Req<'belo_submit_case_docs'>) {
    return this.user(user_ref, 'belo_submit_case_docs', { ...req, user_ref });
  }
  caseDecision(analyst: AnalystCtx, req: Omit<BeloToolRequest<'belo_case_decision'>, 'analyst_id'>) {
    return callTool(this.backend, analyst, 'belo_case_decision', { ...req, analyst_id: analyst.analystId });
  }
  async getCaseTimeline(user_ref: string, hold_id: string) {
    return (await this.user(user_ref, 'belo_get_case_timeline', { user_ref, hold_id })).steps;
  }
}

/** Sin cliente de red: nunca se conecta una cuenta real de Belo. */
export class LiveBeloAdapter implements BeloPort {
  private async no(): Promise<never> {
    throw new BeloError('NOT_ENABLED');
  }
  getBalances = () => this.no();
  listTransactions = () => this.no();
  getTransaction = () => this.no();
  previewTransfer = () => this.no();
  getHoldStatus = () => this.no();
  submitCaseDocs = () => this.no();
  caseDecision = () => this.no();
  getCaseTimeline = () => this.no();
}

export function createBeloPort(env: Record<string, string | undefined>, backend: () => BeloBackend): BeloPort {
  const { BELO_ADAPTER } = parsePlatformEnv(env);
  return BELO_ADAPTER === 'mock' ? new MockBeloAdapter(backend()) : new LiveBeloAdapter();
}
