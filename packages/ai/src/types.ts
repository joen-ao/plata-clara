import { z } from 'zod';

export const AiTask = z.enum(['extract', 'declare', 'case_summary', 'scam_flags']);
export type AiTask = z.infer<typeof AiTask>;

/** De dónde salió la respuesta. `fixture` es escrita a mano: nunca cuenta como resultado de evals. */
export const AiOrigin = z.enum(['live', 'recorded', 'fixture', 'none']);
export type AiOrigin = z.infer<typeof AiOrigin>;

export const AiFailure = z.enum([
  'invalid_input',
  'no_model',
  'no_api_key',
  'timeout',
  'transport_error',
  'refusal',
  'invalid_output',
  'audit_failed',
]);
export type AiFailure = z.infer<typeof AiFailure>;

/** Registro de cada llamada. Es estricto: no admite texto de la usuaria ni del modelo. */
export const AiAuditRecord = z
  .object({
    task: AiTask,
    model: z.string().nullable(),
    prompt_version: z.string(),
    latency_ms: z.number().int().nonnegative(),
    input_tokens: z.number().int().nonnegative(),
    output_tokens: z.number().int().nonnegative(),
    cache_hit: z.boolean(),
    origin: AiOrigin,
    outcome: z.union([z.literal('ok'), AiFailure]),
  })
  .strict();
export type AiAuditRecord = z.infer<typeof AiAuditRecord>;
export type AuditSink = (record: AiAuditRecord) => void | Promise<void>;

export interface AiMeta {
  origin: AiOrigin;
  match: 'exact' | 'approximate' | null;
  /** `null` si hubo respuesta; si no, por qué se usó el fallback. */
  reason: AiFailure | null;
}
