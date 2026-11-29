import { loadAiConfig, memoryStore, createAi, type Ai, type AiAuditRecord, type AiDeps, type ModelResponse, type Transport } from '../src/index';
import type { AiConfig } from '../src/config';
import { createAiContext } from '../src/run';

export const MODEL = 'modelo-de-prueba';
export const config = (over: Partial<AiConfig> = {}): AiConfig => ({ ...loadAiConfig({}), model: MODEL, ...over });

type Block = { tool?: string; input?: unknown; text?: string };
export const reply = (blocks: Block[], stop_reason: ModelResponse['stop_reason'] = 'tool_use'): ModelResponse =>
  ({
    content: blocks.map((b, i) =>
      b.text !== undefined
        ? { type: 'text', text: b.text, citations: null }
        : { type: 'tool_use', id: `t${i}`, name: b.tool, input: b.input, caller: { type: 'direct' } },
    ),
    stop_reason,
    usage: { input_tokens: 100, output_tokens: 20 },
  }) as ModelResponse;

/** Transporte falso: entrega respuestas en orden y guarda cada petición. Sin red. */
export function fakeTransport(responses: (ModelResponse | Error | 'hang')[]) {
  const requests: Parameters<Transport>[0][] = [];
  const transport: Transport = async (params) => {
    const next = responses[Math.min(requests.length, responses.length - 1)];
    requests.push(params);
    if (next === 'hang') return new Promise<never>(() => undefined);
    if (next instanceof Error || next === undefined) throw next ?? new Error('sin respuesta');
    return next;
  };
  return { transport, requests };
}

export function setup(responses: (ModelResponse | Error | 'hang')[], over: Partial<AiConfig> = {}, deps: Partial<AiDeps> = {}) {
  const { transport, requests } = fakeTransport(responses);
  const audits: AiAuditRecord[] = [];
  const all: AiDeps = {
    config: config(over),
    transport,
    store: memoryStore(),
    audit: (r) => void audits.push(r),
    ...deps,
  };
  const ai: Ai = createAi(all);
  return { ai, ctx: createAiContext(all), requests, audits };
}
