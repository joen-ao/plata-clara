import { z } from 'zod';
import { message, type RenderedMessage } from '../catalog';
import { assertNoFreeText } from './assert-no-free-text';

/**
 * Única forma de declarar una respuesta de la API móvil: estricta y sin texto libre.
 * Lanza al declararla (no al usarla), así que un esquema malo no arranca.
 */
export const userFacingResponse = <S extends z.core.$ZodLooseShape>(shape: S) => {
  const schema = z.strictObject(shape);
  assertNoFreeText(schema);
  return schema;
};

export type GuardResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: RenderedMessage; issues: readonly { path: string; code: string }[] };

/**
 * Valida la salida antes de responder. Si falla: 500 con `error` y `issues` a audit_log
 * (solo rutas y códigos, nunca valores).
 */
export const guardResponse = <T extends z.ZodType>(schema: T, value: unknown): GuardResult<z.output<T>> => {
  const parsed = schema.safeParse(value);
  if (parsed.success) return { ok: true, data: parsed.data };
  return {
    ok: false,
    error: message('MSG_GENERIC_ERROR', {}),
    issues: parsed.error.issues.map((i) => ({ path: i.path.map(String).join('.'), code: i.code })),
  };
};
