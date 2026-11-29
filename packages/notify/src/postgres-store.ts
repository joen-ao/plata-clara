import { z } from 'zod';
import { Uuid } from '@plata-clara/core';
import { Notification, NotifyError, type InsertResult, type NoticeStore } from './types';

/** Lo que se usa de `postgres.Sql`, sin depender del paquete. Método a propósito: admite la firma real. */
export interface SqlClient {
  unsafe(query: string, parameters?: (string | null)[]): PromiseLike<readonly Record<string, unknown>[]>;
}

const InsertRow = z.union([
  // jsonb entrega el timestamptz como texto ISO con zona.
  z.object({ ok: z.literal(true), sent_at: z.string().transform((s) => new Date(s).toISOString()) }),
  z.object({ ok: z.literal(false), error: z.enum(['CODE_TAKEN', 'DUPLICATE', 'NOT_FOUND']) }),
]);
const RecordRow = z.union([
  z.object({ ok: z.literal(true), id: Uuid }),
  z.object({ ok: z.literal(false), error: z.enum(['RATE_LIMITED', 'NOT_FOUND']) }),
]);

/** Conexión con el rol `pc_console`: solo puede ejecutar estas funciones, no tocar las tablas. */
export class PostgresNoticeStore implements NoticeStore {
  constructor(private readonly sql: SqlClient) {}

  private async one(query: string, params: (string | null)[]): Promise<unknown> {
    const [row] = await this.sql.unsafe(query, params);
    return row?.['r'];
  }

  // Todo viaja como texto y se convierte en SQL: postgres.js no vuelve a serializar el JSON.
  async insert(n: Parameters<NoticeStore['insert']>[0]): Promise<InsertResult> {
    return InsertRow.parse(
      await this.one(
        `select public.insert_notification($1::text::uuid, $2::text::uuid, $3::text, $4::text::jsonb, $5::text,
           string_to_array($6::text, ','), $7::text, $8::text::jsonb) as r`,
        [n.id, n.user_id, n.message_id, JSON.stringify(n.fields), n.code, n.channels.join(','), n.rendered_sms,
          n.related_entity ? JSON.stringify(n.related_entity) : null],
      ),
    );
  }

  async findByCodes(userId: string, codes: readonly string[]): Promise<Notification[]> {
    const rows = await this.sql.unsafe(
      `select * from public.notices_for($1::text::uuid, string_to_array($2::text, ','))`,
      [userId, codes.join(',')],
    );
    return rows.map((r) => Notification.parse(r));
  }

  async list(userId: string): Promise<Notification[]> {
    const rows = await this.sql.unsafe(`select * from public.notices_for($1::text::uuid)`, [userId]);
    return rows.map((r) => Notification.parse(r));
  }

  async recordVerification(v: Parameters<NoticeStore['recordVerification']>[0]) {
    return RecordRow.parse(
      await this.one(
        `select public.record_verification($1::text::uuid, $2::text, $3::text::integer, $4::text, $5::text::uuid) as r`,
        [v.user_id, v.input_sha256, String(v.input_len), v.verdict, v.matched_notification_id],
      ),
    );
  }

  async recordFlags(userId: string, verificationId: string, flagIds: readonly string[]): Promise<boolean> {
    const flags = z.array(z.string().regex(/^FLAG_[A-Z_]+$/)).max(7).safeParse([...flagIds]);
    if (!flags.success) throw new NotifyError('INVALID_INPUT');
    return z.boolean().parse(
      await this.one(`select public.record_verification_flags($1::text::uuid, $2::text::uuid, $3::text::jsonb) as r`, [
        userId, verificationId, JSON.stringify(flags.data),
      ]),
    );
  }
}
