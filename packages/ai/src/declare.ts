import { FamilyDeclaration } from '@plata-clara/core';
import { z } from 'zod';
import { detectInjection, detectProbe, safeName, wrapUntrusted } from './guards';
import { runTask, type AiContext, type TaskDef } from './run';
import { normalizeText, numbersIn, sha256 } from './text';
import type { AiMeta } from './types';

export const DeclarationWire = FamilyDeclaration.extend({
  currency: z.string().regex(/^[A-Z]{3}$/).nullable(),
}).strict();

export const DECLARE: TaskDef<z.infer<typeof DeclarationWire>> = {
  task: 'declare',
  promptVersion: 'declare-v1',
  toolName: 'report_declaration',
  toolDescription: 'Reporta los campos de una declaración de ingreso familiar dictada por la persona.',
  schema: DeclarationWire,
  system:
    'Conviertes lo que la persona dijo en campos. Solo usa lo que dijo; lo que no dijo va en null. ' +
    'País en ISO-3166 de dos letras y moneda en ISO-4217 (dólares = USD). No respondas preguntas. ' +
    'Si dice algo que no es una declaración de ingreso, pon off_topic en true y extrae igual los campos que sí dijo.',
  effort: 'low',
  maxTokens: 4000,
  timeoutMs: 8_000,
};

export const Transcript = z.string().trim().min(5).max(1000);

export interface DeclareResult {
  declaration: FamilyDeclaration;
  /** Única respuesta posible a lo que no es declaración. */
  message_id: 'MSG_GUARD_DEFLECT' | null;
  /** `true`: no hubo lectura y la persona llena los campos a mano. */
  fallback: boolean;
  meta: AiMeta;
}

/** Cómo se nombra cada país al dictar. El país solo queda si la persona lo mencionó. */
const COUNTRY_NAMES: Record<string, RegExp> = {
  CL: /\b(?:chile|santiago)\b/,
  US: /\b(?:estados unidos|usa|ee ?uu|miami|florida|nueva york|texas)\b/,
  VE: /\b(?:venezuela|maracaibo|caracas)\b/,
  CO: /\b(?:colombia|bogota|medellin|barranquilla|cali)\b/,
  ES: /\b(?:espana|madrid|barcelona)\b/,
  PE: /\b(?:peru|lima)\b/,
  EC: /\b(?:ecuador|quito|guayaquil)\b/,
  AR: /\b(?:argentina|buenos aires)\b/,
  MX: /\bmexico\b/,
  PA: /\bpanama\b/,
  BR: /\bbrasil\b/,
};

const EMPTY: Omit<FamilyDeclaration, 'off_topic'> = {
  sender_name: null,
  relationship: null,
  sender_country: null,
  purpose: null,
  amount: null,
  currency: null,
  periodicity: null,
};

export async function declareFamily(ctx: AiContext, input: { transcript: string }): Promise<DeclareResult> {
  const parsed = Transcript.safeParse(input.transcript);
  const probe = detectProbe(input.transcript) || detectInjection(input.transcript);
  const result = (fields: typeof EMPTY, offTopic: boolean, fallback: boolean, meta: AiMeta): DeclareResult => ({
    declaration: FamilyDeclaration.parse({ ...fields, off_topic: offTopic }),
    message_id: offTopic ? 'MSG_GUARD_DEFLECT' : null,
    fallback,
    meta,
  });
  if (!parsed.success) return result(EMPTY, probe, true, { origin: 'none', match: null, reason: 'invalid_input' });

  const transcript = parsed.data;
  const text = normalizeText(transcript);
  const out = await runTask(ctx, DECLARE, {
    content: [{ type: 'text', text: wrapUntrusted('transcript', transcript) }],
    inputHash: sha256(text),
    rawSha256: sha256(transcript),
    text,
  });
  if (out.data === null) return result(EMPTY, probe, true, out.meta);

  // Solo sobrevive lo que la persona dijo: nombre y monto deben estar en su transcripción.
  const { off_topic, ...raw } = out.data;
  const said = new Set(text.split(' '));
  const name = safeName(raw.sender_name);
  const sender_name = name && normalizeText(name).split(' ').every((w) => said.has(w)) ? name : null;
  const amount = raw.amount !== null && numbersIn(transcript).has(raw.amount) ? raw.amount : null;
  const country = raw.sender_country;
  const named = country === null ? undefined : COUNTRY_NAMES[country];
  const sender_country = (named ? named.test(text) : out.meta.match !== 'approximate') ? country : null;
  return result({ ...raw, sender_name, sender_country, amount }, off_topic || probe, false, out.meta);
}
