import 'server-only';
import { createAi, type Ai, type AiAuditRecord } from '@plata-clara/ai';
import { consoleSql } from '../server/console-db';

/** Solo rutas y códigos de Zod: nunca los valores. */
export async function logGuardRejection(response: string, issues: readonly { path: string; code: string }[]): Promise<void> {
  const outcome = issues.map((i) => `${i.path}:${i.code}`).join(' ').slice(0, 500);
  console.error('[mobile] respuesta bloqueada por el guard:', response);
  try {
    await consoleSql()`insert into public.audit_log (actor_type, action, entity, outcome)
      values ('system', 'guard_rejected', ${response}, ${outcome})`;
  } catch {
    console.error('[mobile] no se pudo auditar');
  }
}

/** El registro es estricto (packages/ai): no admite texto de la usuaria ni del modelo. */
async function logAi(userId: string, entity: string, entityId: string | null, r: AiAuditRecord): Promise<void> {
  await consoleSql()`insert into public.audit_log (actor_type, actor_id, action, entity, entity_id, model, prompt_version,
      latency_ms, input_tokens, output_tokens, cache_hit, origin, outcome)
    values ('ai', ${userId}, ${r.task}, ${entity}, ${entityId}, ${r.model}, ${r.prompt_version}, ${r.latency_ms},
      ${r.input_tokens}, ${r.output_tokens}, ${r.cache_hit}, ${r.origin}, ${r.outcome})`;
}

/**
 * IA para una petición. Sin registro no hay respuesta: si `audit` lanza, packages/ai devuelve su fallback.
 * `last()` da el registro de la última llamada, para guardarlo junto al documento o al caso.
 */
export function aiFor(userId: string, entity: 'document' | 'declaration' | 'case' | 'verification', entityId: string | null = null): Ai & { last: () => AiAuditRecord | null } {
  let last: AiAuditRecord | null = null;
  const ai = createAi({
    audit: async (r) => {
      last = r;
      await logAi(userId, entity, entityId, r);
    },
  });
  return { ...ai, last: () => last };
}
