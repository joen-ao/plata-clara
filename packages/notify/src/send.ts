import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Uuid } from '@plata-clara/core';
import { deriveCode } from './code';
import { containsLink, containsPhone } from './text';
import {
  NoticeChannel,
  NotifyError,
  RelatedEntity,
  type NewNotification,
  type Notification,
  type NoticeStore,
  type RenderMessage,
} from './types';

export const SendInput = z
  .object({
    user_id: Uuid,
    message_id: z.string().regex(/^MSG_[A-Z0-9_]+$/),
    fields: z.record(z.string(), z.unknown()),
    channels: z.array(NoticeChannel).min(1).max(3),
    related_entity: RelatedEntity.optional(),
  })
  .strict();
export type SendInput = z.input<typeof SendInput>;

/** Todo lo que sale en un push. Sin campos para montos, textos ni enlaces. */
export interface PushPayload {
  user_id: string;
  body: string;
  data: { notification_id: string };
}
export type PushSender = (p: PushPayload) => Promise<void>;

export interface NotifierDeps {
  store: NoticeStore;
  render: RenderMessage;
  /** NOTICE_HMAC_SECRET, solo en el servidor. */
  secret: string;
  /** Sin remitente, el aviso queda en la bandeja y el celular usa su notificación local. */
  push?: PushSender;
  newId?: () => string;
}

export interface SendResult {
  notification: Notification;
  push: 'not_requested' | 'sent' | 'failed' | 'no_sender';
}

const MAX_CODE_ATTEMPTS = 20;
const MACHINE_VALUE = /^(?:\d{4}-\d{2}(?:-\d{2}(?:T[\d:.]+(?:Z|[+-]\d{2}:\d{2}))?)?|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

function assertCleanFields(value: unknown): void {
  if (typeof value === 'string') {
    if (containsLink(value)) throw new NotifyError('INVALID_INPUT', 'campo con enlace');
    if (!MACHINE_VALUE.test(value) && containsPhone(value)) throw new NotifyError('INVALID_INPUT', 'campo con teléfono');
  } else if (Array.isArray(value)) {
    value.forEach(assertCleanFields);
  } else if (typeof value === 'object' && value !== null) {
    for (const [k, v] of Object.entries(value)) {
      assertCleanFields(k);
      assertCleanFields(v);
    }
  }
}

const rendered = (render: RenderMessage, id: string, fields: Record<string, unknown>, channel: NoticeChannel): string => {
  let text: string;
  try {
    text = render(id, fields, channel);
  } catch {
    // El detalle puede traer datos personales; no se propaga.
    throw new NotifyError('INVALID_INPUT', `el catálogo rechazó ${id} en ${channel}`);
  }
  if (containsLink(text)) throw new NotifyError('INVALID_INPUT', `${id} contiene un enlace`);
  return text;
};

/**
 * Registra el aviso y lo reparte. La bandeja va siempre; el SMS es simulado (solo se guarda su texto).
 * El push sale después del registro y su fallo no lo deshace.
 */
export function createNotifier(deps: NotifierDeps) {
  return {
    async send(input: SendInput): Promise<SendResult> {
      const parsed = SendInput.safeParse(input);
      if (!parsed.success) throw new NotifyError('INVALID_INPUT');
      const i = parsed.data;
      const channels = NoticeChannel.options.filter((c) => c === 'in_app' || i.channels.includes(c));
      assertCleanFields(i.fields);
      rendered(deps.render, i.message_id, i.fields, 'in_app');
      const pushBody = channels.includes('push') ? rendered(deps.render, 'MSG_PUSH_GENERIC', {}, 'push') : null;

      const id = (deps.newId ?? randomUUID)();
      for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
        const code = deriveCode(deps.secret, i.user_id, id, attempt);
        const n: NewNotification = {
          id,
          user_id: i.user_id,
          message_id: i.message_id,
          fields: i.fields,
          code,
          channels,
          rendered_sms: channels.includes('sms') ? rendered(deps.render, 'MSG_SMS_GENERIC', { notice_code: code }, 'sms') : null,
          related_entity: i.related_entity ?? null,
        };
        const r = await deps.store.insert(n);
        if (r.ok) {
          const notification = { ...n, sent_at: r.sent_at, read_at: null };
          return { notification, push: await deliverPush(deps.push, notification, pushBody) };
        }
        if (r.error === 'NOT_FOUND') throw new NotifyError('NOT_FOUND');
        if (r.error === 'DUPLICATE') throw new NotifyError('INTERNAL', 'id de aviso repetido');
      }
      throw new NotifyError('INTERNAL', 'no hay código libre');
    },
  };
}
export type Notifier = ReturnType<typeof createNotifier>;

async function deliverPush(push: PushSender | undefined, n: Notification, body: string | null): Promise<SendResult['push']> {
  if (body === null) return 'not_requested';
  if (!push) return 'no_sender';
  try {
    await push({ user_id: n.user_id, body, data: { notification_id: n.id } });
    return 'sent';
  } catch {
    return 'failed';
  }
}
