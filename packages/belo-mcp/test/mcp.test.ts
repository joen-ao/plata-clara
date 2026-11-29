import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it, vi } from 'vitest';
import { BELO_TOOL_NAMES, BeloError } from '@plata-clara/core';
import {
  ALLOWLIST,
  createBeloMcpServer,
  createBeloPort,
  LiveBeloAdapter,
  MockBeloAdapter,
  mockPreview,
  TOOL_DEFINITIONS,
  type BeloBackend,
  type CallerCtx,
} from '../src';

const U = '00000000-0000-4000-8000-00000000000a';
const OTHER = '00000000-0000-4000-8000-00000000000b';
const ANALYST = '00000000-0000-4000-8000-00000000000c';
const ID = '00000000-0000-4000-8000-0000000000aa';

const backend = (over: Partial<BeloBackend> = {}): BeloBackend => ({
  getBalances: vi.fn(async () => ({ balances: [] })),
  listTransactions: vi.fn(async () => ({ transactions: [] })),
  getTransaction: vi.fn(async () => { throw new BeloError('NOT_FOUND'); }),
  previewTransfer: vi.fn(async (i) => mockPreview(i)),
  getHoldStatus: vi.fn(async () => { throw new BeloError('NOT_FOUND'); }),
  submitCaseDocs: vi.fn(async () => ({ case_id: ID, status: 'submitted' as const })),
  caseDecision: vi.fn(async () => ({ hold_status: 'released' as const })),
  getCaseTimeline: vi.fn(async () => ({ steps: [] })),
  ...over,
});

async function connect(ctx: CallerCtx, b = backend()) {
  const server = createBeloMcpServer(b, ctx);
  const client = new Client({ name: 't', version: '0' });
  const [x, y] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(x), client.connect(y)]);
  const call = async (name: string, args: Record<string, unknown>) => {
    const r = await client.callTool({ name, arguments: args });
    const text = (r.content as { text: string }[])[0]?.text ?? '';
    return { isError: r.isError === true, body: JSON.parse(text) as Record<string, unknown> };
  };
  return { client, call, b };
}
const user: CallerCtx = { kind: 'user', userRef: U };
const analyst: CallerCtx = { kind: 'analyst', analystId: ANALYST };

describe('listado de tools', () => {
  it('son exactamente 8 y la consola las ve todas', async () => {
    const { client } = await connect(analyst);
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([...BELO_TOOL_NAMES].sort());
    expect(tools).toHaveLength(8);
  });
  it('ninguna ejecuta transferencias', () => {
    for (const n of BELO_TOOL_NAMES) expect(n).not.toMatch(/execute|send|confirm|pay|withdraw/);
  });
  it('ningún agente ve belo_case_decision', async () => {
    for (const ctx of [user, { kind: 'case_agent', userRef: U } as const]) {
      const { client } = await connect(ctx);
      expect((await client.listTools()).tools.map((t) => t.name)).not.toContain('belo_case_decision');
    }
    expect([...ALLOWLIST.case_agent].sort()).toEqual(['belo_get_case_timeline', 'belo_get_transaction']);
  });
  it('ningún esquema expone riesgo y todos son estrictos', () => {
    const forbidden = /risk|ros_|score|flag|threshold|umbral/i;
    for (const t of TOOL_DEFINITIONS) {
      const json = JSON.stringify([t.inputSchema, t.outputSchema]);
      expect(forbidden.test(json), t.name).toBe(false);
      // "escalated" solo existe en la entrada de la tool del analista.
      if (t.name !== 'belo_case_decision') expect(/escalat/i.test(json), t.name).toBe(false);
    }
    for (const t of TOOL_DEFINITIONS) {
      expect(t.outputSchema).toMatchObject({ additionalProperties: false });
    }
  });
});

describe('entradas', () => {
  it.each(BELO_TOOL_NAMES)('%s con entrada inválida → INVALID_INPUT', async (name) => {
    const { call } = await connect(analyst);
    expect(await call(name, { nope: 1 })).toEqual({ isError: true, body: { code: 'INVALID_INPUT' } });
  });
  it('no se puede pedir datos de otra usuaria', async () => {
    const { call, b } = await connect(user);
    expect((await call('belo_get_balances', { user_ref: OTHER })).body).toEqual({ code: 'FORBIDDEN' });
    expect((await call('belo_get_case_timeline', { user_ref: OTHER, hold_id: ID })).body).toEqual({ code: 'FORBIDDEN' });
    expect(b.getBalances).not.toHaveBeenCalled();
  });
  it('un error interno no filtra detalles', async () => {
    const { call } = await connect(user, backend({ getBalances: async () => { throw new Error('relation compliance_x'); } }));
    expect((await call('belo_get_balances', { user_ref: U })).body).toEqual({ code: 'INTERNAL' });
  });
  it('una salida con campos extra no sale', async () => {
    const leaky = backend({ getBalances: async () => ({ balances: [], risk_score: 9 }) as never });
    const { call } = await connect(user, leaky);
    expect((await call('belo_get_balances', { user_ref: U })).body).toEqual({ code: 'INTERNAL' });
  });
});

describe('belo_submit_case_docs', () => {
  it('sin documentos ni declaración → INVALID_INPUT; con cualquiera de los dos llega al backend', async () => {
    const { call, b } = await connect(user);
    const args = { user_ref: U, hold_id: ID };
    for (const bad of [{ ...args, document_refs: [] }, args, { ...args, declaration_ref: ID }]) {
      expect(await call('belo_submit_case_docs', bad)).toEqual({ isError: true, body: { code: 'INVALID_INPUT' } });
    }
    expect(b.submitCaseDocs).not.toHaveBeenCalled();
    expect((await call('belo_submit_case_docs', { ...args, document_refs: [], declaration_ref: ID })).body).toEqual({ case_id: ID, status: 'submitted' });
    expect(b.submitCaseDocs).toHaveBeenLastCalledWith({ ...args, document_refs: [], declaration_ref: ID });
    expect((await call('belo_submit_case_docs', { ...args, document_refs: [ID] })).isError).toBe(false);
  });
  it('el port recorre el mismo camino', async () => {
    const make = backend();
    const port = new MockBeloAdapter(make);
    await expect(port.submitCaseDocs(U, { hold_id: ID, document_refs: [] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(await port.submitCaseDocs(U, { hold_id: ID, document_refs: [], declaration_ref: ID })).toMatchObject({ status: 'submitted' });
  });
});

describe('belo_case_decision', () => {
  const args = { case_id: ID, decision: 'approved', analyst_id: ANALYST };
  it.each([undefined, '', '12345', 'abcdef'])('código %s → APPROVAL_REQUIRED', async (approval_code) => {
    const { call, b } = await connect(analyst);
    const r = await call('belo_case_decision', { ...args, ...(approval_code === undefined ? {} : { approval_code }) });
    expect(r.body).toEqual({ code: 'APPROVAL_REQUIRED' });
    expect(b.caseDecision).not.toHaveBeenCalled();
  });
  it('la usuaria o un agente → APPROVAL_REQUIRED aunque traiga código', async () => {
    for (const ctx of [user, { kind: 'case_agent', userRef: U } as const]) {
      const { call } = await connect(ctx);
      expect((await call('belo_case_decision', { ...args, approval_code: '123456' })).body).toEqual({ code: 'APPROVAL_REQUIRED' });
    }
  });
  it('no se puede decidir a nombre de otro analista', async () => {
    const { call } = await connect(analyst);
    expect((await call('belo_case_decision', { ...args, analyst_id: OTHER, approval_code: '123456' })).body).toEqual({ code: 'FORBIDDEN' });
  });
});

describe('createBeloPort', () => {
  it('seed + live no arranca', () =>
    expect(() => createBeloPort({ DEMO_MODE: 'seed', BELO_ADAPTER: 'live' }, backend)).toThrow());
  it('live responde NOT_ENABLED y no crea backend', async () => {
    const make = vi.fn(backend);
    const port = createBeloPort({ BELO_ADAPTER: 'live' }, make);
    expect(port).toBeInstanceOf(LiveBeloAdapter);
    await expect(port.getBalances(U)).rejects.toMatchObject({ code: 'NOT_ENABLED' });
    expect(make).not.toHaveBeenCalled();
  });
  it('por defecto es mock y recorre el MCP', async () => {
    const port = createBeloPort({}, backend);
    expect(port).toBeInstanceOf(MockBeloAdapter);
    expect(await port.getBalances(U)).toEqual([]);
    await expect(port.getTransaction(U, ID)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const p = await port.previewTransfer(U, { from_currency: 'USD', to_currency: 'VES', amount: 100, destination: { country: 'VE' } });
    expect(p).toMatchObject({ fee: 1.5, simulated: true });
    await expect(
      port.previewTransfer(U, { from_currency: 'COP', to_currency: 'VES', amount: 100, destination: { country: 'VE' } }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });
});
