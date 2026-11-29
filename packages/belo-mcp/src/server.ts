import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema, type Tool } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BELO_TOOL_NAMES, BeloError, BeloToolSchemas, type BeloToolName } from '@plata-clara/core';
import type { BeloBackend } from './backend';
import { ALLOWLIST, type CallerCtx } from './context';

const DESCRIPTIONS: Record<BeloToolName, string> = {
  belo_get_balances: 'Saldos disponibles y retenidos (mock).',
  belo_list_transactions: 'Movimientos de la usuaria (mock).',
  belo_get_transaction: 'Detalle de un movimiento (mock).',
  belo_preview_transfer: 'Cotización simulada. No ejecuta ninguna transferencia.',
  belo_get_hold_status: 'PROPUESTA: estado público de una retención, sin motivos ni señales.',
  belo_submit_case_docs: 'PROPUESTA: envía documentos de la usuaria, o su declaración familiar, para revisión humana.',
  belo_case_decision: 'PROPUESTA: decisión de un analista; exige código humano de un solo uso.',
  belo_get_case_timeline: 'PROPUESTA: pasos públicos del caso.',
};

const jsonSchema = (s: z.ZodType, io: 'input' | 'output') =>
  z.toJSONSchema(s, { io, target: 'draft-7' }) as Tool['inputSchema'];

export const TOOL_DEFINITIONS: Tool[] = BELO_TOOL_NAMES.map((name) => ({
  name,
  description: DESCRIPTIONS[name],
  inputSchema: jsonSchema(BeloToolSchemas[name].input, 'input'),
  outputSchema: jsonSchema(BeloToolSchemas[name].output, 'output') as NonNullable<Tool['outputSchema']>,
}));

async function dispatch(b: BeloBackend, name: BeloToolName, args: unknown, ctx: CallerCtx): Promise<unknown> {
  const parsed = BeloToolSchemas[name].input.safeParse(args);
  if (!parsed.success) throw new BeloError('INVALID_INPUT');
  const input = parsed.data;
  if ('user_ref' in input && ctx.kind !== 'analyst' && input.user_ref !== ctx.userRef) {
    throw new BeloError('FORBIDDEN');
  }
  const as = <T extends BeloToolName>() => input as z.infer<(typeof BeloToolSchemas)[T]['input']>;
  switch (name) {
    case 'belo_get_balances':
      return b.getBalances(as<typeof name>().user_ref);
    case 'belo_list_transactions':
      return b.listTransactions(as<typeof name>());
    case 'belo_get_transaction':
      return b.getTransaction(as<typeof name>());
    case 'belo_preview_transfer':
      return b.previewTransfer(as<typeof name>());
    case 'belo_get_hold_status':
      return b.getHoldStatus(as<typeof name>());
    case 'belo_submit_case_docs':
      return b.submitCaseDocs(as<typeof name>());
    case 'belo_get_case_timeline':
      return b.getCaseTimeline(as<typeof name>());
    case 'belo_case_decision': {
      const i = as<typeof name>();
      if (ctx.kind !== 'analyst' || i.analyst_id !== ctx.analystId) throw new BeloError('FORBIDDEN');
      if (!i.approval_code || !/^\d{6}$/.test(i.approval_code)) throw new BeloError('APPROVAL_REQUIRED');
      return b.caseDecision(i);
    }
  }
}

const reply = (value: object, isError = false) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value) }],
  ...(isError ? { isError } : { structuredContent: value as Record<string, unknown> }),
});

/** Un servidor por contexto: el contexto viene de la sesión y no se puede cambiar por argumentos. */
export function createBeloMcpServer(backend: BeloBackend, ctx: CallerCtx): Server {
  const server = new Server({ name: 'belo-mcp-mock', version: '0.1.0' }, { capabilities: { tools: {} } });
  const allowed = ALLOWLIST[ctx.kind];

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOL_DEFINITIONS.filter((t) => allowed.has(t.name as BeloToolName)),
  }));

  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    try {
      const name = BELO_TOOL_NAMES.find((n) => n === params.name);
      if (!name) throw new BeloError('NOT_FOUND');
      if (!allowed.has(name)) {
        // La decisión sin sesión de analista se rechaza por falta de aprobación humana (H3.3).
        throw new BeloError(name === 'belo_case_decision' ? 'APPROVAL_REQUIRED' : 'FORBIDDEN');
      }
      const out = await dispatch(backend, name, params.arguments ?? {}, ctx);
      return reply(BeloToolSchemas[name].output.parse(out));
    } catch (e) {
      // Los errores internos no salen: podrían llevar detalles de la base.
      return reply({ code: e instanceof BeloError ? e.code : 'INTERNAL' }, true);
    }
  });
  return server;
}
