import { CatalogIdSchema } from '@plata-clara/core';
import { deriveCode } from './code';
import type { SqlClient } from './postgres-store';

/** Bienvenida sembrada hace 10 días, igual para Yorgelis y su gemela salvo ids y código. */
export const WELCOME_NOTICES = [
  { id: '16000000-0000-4000-8000-000000000001', user_id: '10000000-0000-4000-8000-000000000001' },
  { id: '16000000-0000-4000-8000-000000000002', user_id: '10000000-0000-4000-8000-000000000002' },
] as const;

/** F4 §9 pide una bienvenida pero no le da id. Mientras el catálogo no la tenga, se usa el pie de avisos. */
export const WELCOME_MESSAGE_ID = CatalogIdSchema.safeParse('MSG_NOTICE_WELCOME').success
  ? 'MSG_NOTICE_WELCOME'
  : 'MSG_NOTICE_FOOTER';

/**
 * Se llama después de `demo.reset()` (script o ruta de la consola): el código sale del secreto del
 * servidor, que la base no conoce. Repetirla no duplica nada.
 */
export async function seedWelcomeNotices(sql: SqlClient, secret: string): Promise<void> {
  const [a, b] = WELCOME_NOTICES.map((n) => deriveCode(secret, n.user_id, n.id));
  await sql.unsafe('select demo.seed_welcome_notices($1::text, $2::text, $3::text)', [WELCOME_MESSAGE_ID, a ?? '', b ?? '']);
}
