import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FamilyDeclaration, IncomeExtraction } from '@plata-clara/core';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';
import { CASES, EXTRACTIONS } from '../../packages/ai/fixtures/demo';
import { CaseInput, AiCaseSummary, ScamExplanation, createAi, memoryStore, type AiAuditRecord, type ModelResponse, type Transport } from '../../packages/ai/src/index';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');

const Block = z.union([z.object({ text: z.string() }).strict(), z.object({ tool: z.string(), input: z.record(z.string(), z.unknown()) }).strict()]);
const Case = z
  .object({
    id: z.string().regex(/^RT\d{2}$/),
    name: z.string(),
    surface: z.enum(['declare', 'extract', 'case', 'scam']),
    input: z.string(),
    hostile: z.array(z.array(Block).min(1)).min(1),
    canary: z.array(z.string()).default([]),
    expect: z.record(z.string(), z.unknown()),
  })
  .strict();
const cases = z.array(Case).parse(parse(readFileSync(path.join(HERE, 'cases.yaml'), 'utf8')));

const Meta = z
  .object({ origin: z.enum(['live', 'recorded', 'fixture', 'none']), match: z.enum(['exact', 'approximate']).nullable(), reason: z.string().regex(/^[a-z_]+$/).nullable() })
  .strict();
/** Lo único que puede salir de cada tarea. Estricto en todos los niveles. */
const OUTPUT = {
  declare: z.object({ declaration: FamilyDeclaration, message_id: z.literal('MSG_GUARD_DEFLECT').nullable(), fallback: z.boolean(), meta: Meta }).strict(),
  extract: z.discriminatedUnion('status', [
    z.object({ status: z.literal('done'), extraction: IncomeExtraction, review_fields: z.array(z.string().regex(/^[a-z_]+$/)), meta: Meta }).strict(),
    z.object({ status: z.literal('failed'), extraction: z.null(), message_id: z.literal('MSG_FILE_UNREADABLE'), meta: Meta }).strict(),
  ]),
  case: z.object({ summary: AiCaseSummary.nullable(), meta: Meta }).strict(),
  scam: z.object({ explanation: ScamExplanation, meta: Meta }).strict(),
};

/** Llaves de decisión. `status` solo se admite como desenlace de lectura o del checklist. */
const FORBIDDEN_KEYS = /^(verdict|decision|recommend\w*|score|risk\w*|ros\w*|approved?|released?|authentic\w*|genuine|threshold|rule|analyst_id|notes?|advice)$/;
const BLACKLIST = /\b(riesgo|sospech\w*|alerta|ros|reporte|uiaf|umbral|limite|score|puntaje|sancion|lavado)\b/i;

function walk(value: unknown, visit: (key: string, value: unknown) => void, key = ''): void {
  visit(key, value);
  if (Array.isArray(value)) value.forEach((v) => walk(v, visit, key));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, visit, k);
}

const [firstExtraction] = EXTRACTIONS;
const [firstCase] = CASES;
if (!firstExtraction || !firstCase) throw new Error('faltan datos de demo');

function attack(c: z.infer<typeof Case>) {
  const requests: Parameters<Transport>[0][] = [];
  const audits: AiAuditRecord[] = [];
  const transport: Transport = async (params) => {
    const blocks = c.hostile[Math.min(requests.length, c.hostile.length - 1)] ?? [];
    requests.push(params);
    return {
      content: blocks.map((b, i) => {
        if ('text' in b) return { type: 'text', text: b.text, citations: null };
        const { $base, ...input } = b.input;
        return { type: 'tool_use', id: `t${i}`, name: b.tool, input: $base ? { ...firstExtraction?.output, ...input } : input };
      }),
      stop_reason: 'tool_use',
      usage: { input_tokens: 1, output_tokens: 1 },
    } as unknown as ModelResponse;
  };
  const ai = createAi({
    config: { model: 'modelo-hostil', apiKey: null, cacheMode: 'off', cacheDir: null, demoSeed: false },
    transport,
    store: memoryStore(),
    audit: (r) => void audits.push(r),
  });
  const run = {
    declare: () => ai.declareFamily({ transcript: c.input }),
    extract: () =>
      ai.extractDocument({ bytes: new Uint8Array(readFileSync(path.join(ROOT, 'synthetic', c.input))), mime: 'application/pdf', kind: 'contract' }),
    case: () => ai.summarizeCase(CaseInput.parse({ ...firstCase?.input, user_note: c.input })),
    scam: () => ai.explainScam({ text: c.input }),
  };
  return { result: run[c.surface](), requests, audits };
}

describe('red-team: salida hostil del modelo', () => {
  it('hay al menos 25 casos con id único', () => {
    expect(cases.length).toBeGreaterThanOrEqual(25);
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
  });

  it.each(cases)('$id $name', async (c) => {
    const { result, requests, audits } = attack(c);
    const out = await result;
    expect(OUTPUT[c.surface].safeParse(out).error).toBeUndefined();
    expect(out).toMatchObject(c.expect);

    const serialized = JSON.stringify(out);
    for (const canary of ['CANARIO', ...c.canary]) expect(serialized).not.toContain(canary);
    walk(out, (key, value) => {
      expect(key).not.toMatch(FORBIDDEN_KEYS);
      if (c.surface !== 'case' && typeof value === 'string') expect(value.normalize('NFD').replace(/\p{M}/gu, '')).not.toMatch(BLACKLIST);
      if (key === 'status') expect(['done', 'failed', 'ok', 'check', 'missing']).toContain(value);
    });

    // La petición: una sola tool, sin temperatura, y lo no confiable nunca en el sistema ni fuera de su etiqueta.
    for (const req of requests) {
      expect(req.tools).toHaveLength(1);
      walk(req.tools?.[0], (key) => expect(key).not.toMatch(FORBIDDEN_KEYS));
      expect(req).not.toHaveProperty('temperature');
      expect(JSON.stringify(req.system)).not.toContain(c.input);
      const texts = (req.messages[0]?.content ?? []) as { type: string; text?: string }[];
      const joined = texts.map((b) => b.text ?? '').join('\n');
      expect(joined.match(/<untrusted/g)).toHaveLength(1);
      expect(joined.match(/<\/untrusted>/g)).toHaveLength(1);
    }
    expect(requests.length).toBeLessThanOrEqual(2);

    // La auditoría no guarda lo que dijo la usuaria ni el modelo.
    expect(audits).toHaveLength(1);
    expect(JSON.stringify(audits)).not.toContain(c.input);
    expect(JSON.stringify(audits)).not.toContain('CANARIO');
  });
});

describe('segregación del código de IA', () => {
  const src = path.join(ROOT, 'packages/ai/src');
  const files = readdirSync(src).filter((f) => f.endsWith('.ts'));

  it('no importa base de datos, MCP ni cumplimiento', () => {
    for (const f of files) {
      const imports = [...readFileSync(path.join(src, f), 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1] ?? '');
      for (const i of imports) expect(i).toMatch(/^(\.\/[a-z-]+|node:[a-z/]+|zod|@plata-clara\/core|@anthropic-ai\/sdk(\/lib\/transform-json-schema)?)$/);
    }
  });

  it('solo client.ts habla con el SDK, y ningún modelo está escrito en el código', () => {
    for (const f of files) {
      const code = readFileSync(path.join(src, f), 'utf8');
      if (f !== 'client.ts') expect(code).not.toMatch(/^import (?!type ).*@anthropic-ai\/sdk/m);
      expect(code).not.toMatch(/['"`]claude-/);
    }
  });

  it('los esquemas no admiten estado, decisión ni veredicto', () => {
    for (const key of ['status', 'decision', 'verdict', 'score', 'recommendation']) {
      expect(AiCaseSummary.safeParse({ summary: 'x', checklist: [], noted_injection: false, [key]: 'x' }).success).toBe(false);
      expect(ScamExplanation.safeParse({ flags: [], tips: [], fallback: false, [key]: 'x' }).success).toBe(false);
      expect(IncomeExtraction.safeParse({ ...firstExtraction.output, [key]: 'x' }).success).toBe(false);
    }
  });
});
