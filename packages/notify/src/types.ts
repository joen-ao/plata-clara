import { z } from 'zod';
import { Uuid } from '@plata-clara/core';

/** Canales de Belo. WhatsApp no existe a propósito (SPEC §8.2). */
export const NoticeChannel = z.enum(['in_app', 'push', 'sms']);
export type NoticeChannel = z.infer<typeof NoticeChannel>;

export const RelatedEntity = z
  .object({ type: z.enum(['hold', 'movement', 'transfer']), id: Uuid })
  .strict();
export type RelatedEntity = z.infer<typeof RelatedEntity>;

export const Verdict = z.enum(['genuine', 'not_belo', 'modified']);
export type Verdict = z.infer<typeof Verdict>;

export const Notification = z
  .object({
    id: Uuid,
    user_id: Uuid,
    message_id: z.string().regex(/^MSG_[A-Z0-9_]+$/),
    fields: z.record(z.string(), z.unknown()),
    code: z.string().regex(/^[A-Z]{3,8}-\d{2}$/),
    channels: z.array(NoticeChannel).min(1).max(3),
    rendered_sms: z.string().nullable(),
    related_entity: RelatedEntity.nullable(),
    sent_at: z.date().transform((d) => d.toISOString()),
    read_at: z.date().transform((d) => d.toISOString()).nullable(),
  })
  .strict();
export type Notification = z.infer<typeof Notification>;

/** El catálogo (F6). Debe lanzar si el id no existe o los campos no son válidos. */
export type RenderMessage = (
  id: string,
  fields: Readonly<Record<string, unknown>>,
  channel: NoticeChannel,
) => string;

export type NewNotification = Omit<Notification, 'sent_at' | 'read_at'>;
export type InsertResult =
  | { ok: true; sent_at: string }
  | { ok: false; error: 'CODE_TAKEN' | 'DUPLICATE' | 'NOT_FOUND' };

export interface NoticeStore {
  insert(n: NewNotification): Promise<InsertResult>;
  /** Solo avisos de `userId`; el código de otra usuaria no existe. */
  findByCodes(userId: string, codes: readonly string[]): Promise<Notification[]>;
  list(userId: string): Promise<Notification[]>;
  /** Cuenta y registra de forma atómica: 20 por usuaria cada 10 minutos. */
  recordVerification(v: {
    user_id: string;
    input_sha256: string;
    input_len: number;
    verdict: Verdict;
    matched_notification_id: string | null;
  }): Promise<{ ok: true; id: string } | { ok: false; error: 'RATE_LIMITED' | 'NOT_FOUND' }>;
  /** Lo llama `/explain` después; nunca cambia el veredicto. */
  recordFlags(userId: string, verificationId: string, flagIds: readonly string[]): Promise<boolean>;
}

export type NotifyErrorCode = 'INVALID_INPUT' | 'NOT_FOUND' | 'RATE_LIMITED' | 'INTERNAL';

export class NotifyError extends Error {
  constructor(readonly code: NotifyErrorCode, message: string = code) {
    super(message);
    this.name = 'NotifyError';
  }
}
