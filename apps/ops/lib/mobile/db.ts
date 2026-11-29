import 'server-only';
import { z } from 'zod';
import type { UserDb } from './session';

/** Falla cerrado: un error de la base nunca se confunde con "no hay datos". */
export class DbError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'DbError';
  }
}
type Result = { data: unknown; error: { code?: string } | null };

export function rows<S extends z.ZodType>(schema: S, r: Result): z.output<S>[] {
  if (r.error) throw new DbError(r.error.code ?? 'DB');
  return z.array(schema).parse(r.data ?? []);
}
export const first = <S extends z.ZodType>(schema: S, r: Result): z.output<S> | null => rows(schema, r)[0] ?? null;

export async function rpc<S extends z.ZodType>(db: UserDb, fn: UserRpc, args: Record<string, unknown>, schema: S): Promise<z.output<S>> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new DbError(error.code);
  return schema.parse(data);
}
/** Lo único que la API ejecuta con el JWT de la usuaria. */
type UserRpc =
  | 'apply_savings' | 'apply_remittance' | 'pending_save_suggestion' | 'mark_notice_read' | 'create_income_source' | 'replace_income_source';

// Únicas tablas donde la usuaria inserta: columnas cerradas por grant y filas propias por RLS.
export const insertContact = (db: UserDb, row: Record<string, unknown>) => {
  const target = db.from('trusted_contacts');
  return target.insert(row).select('id').single();
};
/** Sin `select`: la usuaria no lee la tabla, solo la vista. */
export const insertDocument = (db: UserDb, row: Record<string, unknown>) => {
  const target = db.from('documents');
  return target.insert(row);
};
