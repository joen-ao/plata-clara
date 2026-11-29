import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Uuid } from '@plata-clara/core';
import { canonical, containsLink, findCodes } from './text';
import { findSpokenCodes, spoken } from './voice';
import { NotifyError, type Notification, type NoticeStore, type RenderMessage, type Verdict } from './types';

export const InputMode = z.enum(['paste', 'voice']);
export type InputMode = z.infer<typeof InputMode>;

export const VerifyInput = z
  .object({ user_id: Uuid, text: z.string().min(3).max(2000), input_mode: InputMode.default('paste') })
  .strict();

export const VERDICT_MESSAGE = {
  genuine: 'MSG_VERIFY_GENUINE',
  not_belo: 'MSG_VERIFY_NOT_BELO',
  modified: 'MSG_VERIFY_CODE_BUT_MODIFIED',
} as const satisfies Record<Verdict, string>;

/**
 * Textos que Belo sí mostró o envió para este aviso, siempre con su código:
 * - el código solo (la persona lo escribe para consultarlo) o su etiqueta;
 * - el SMS exacto;
 * - el aviso de la bandeja con su código, con o sin el pie.
 * El texto de bandeja SIN código no está: sin código no hay nada que el registro pueda confirmar.
 */
export function acceptedTexts(n: Notification, render: RenderMessage): string[] {
  const texts = [n.code];
  if (n.rendered_sms !== null) texts.push(n.rendered_sms);
  try {
    const body = render(n.message_id, n.fields, 'in_app');
    const label = render('MSG_NOTICE_CODE_LABEL', { notice_code: n.code }, 'in_app');
    const footer = render('MSG_NOTICE_FOOTER', {}, 'in_app');
    texts.push(label, `${body} ${n.code}`, `${body} ${label}`, `${body} ${label} ${footer}`, `${body} ${n.code} ${footer}`);
  } catch {
    // Un mensaje retirado del catálogo deja válidos solo el código y el SMS guardado.
  }
  return texts;
}

const codesIn = (text: string, mode: InputMode): string[] =>
  mode === 'voice' ? [...new Set([...findCodes(text), ...findSpokenCodes(text)])] : findCodes(text);

export interface Decision {
  verdict: Verdict;
  notification: Notification | null;
}

/**
 * F4 §6, determinístico: no hay IA ni red. `own` son los avisos de ESTA usuaria.
 * - Sin código propio → `not_belo` (también si el código es de otra usuaria).
 * - Igual a un texto que enviamos (salvo espacios, mayúsculas y tildes) → `genuine`.
 * - Cualquier otra cosa con un código propio (enlace, teléfono, texto extra, varios códigos,
 *   letras disfrazadas, un fragmento) → `modified`.
 * Dictado (`voice`): el código puede venir hablado y la comparación ignora la puntuación, que la pone el dictado.
 */
export function decide(text: string, own: readonly Notification[], render: RenderMessage, mode: InputMode = 'paste'): Decision {
  const codes = codesIn(text, mode);
  const matches = codes.flatMap((c) => own.filter((n) => n.code === c));
  const [first] = matches;
  if (first === undefined) return { verdict: 'not_belo', notification: null };
  if (codes.length === 1 && !containsLink(text)) {
    const comparable = mode === 'voice' ? (t: string) => spoken(canonical(t)).text : canonical;
    const input = comparable(text);
    if (acceptedTexts(first, render).some((t) => comparable(t) === input)) {
      return { verdict: 'genuine', notification: first };
    }
  }
  return { verdict: 'modified', notification: first };
}

export interface VerifyResult {
  verification_id: string;
  verdict: Verdict;
  message_id: (typeof VERDICT_MESSAGE)[Verdict];
  fields: { sent_at?: string };
  notification_id?: string;
}

/** Lanza `NotifyError('RATE_LIMITED')` en la verificación 21 de 10 minutos. Solo se guarda el hash. */
export async function verifyNotice(
  deps: { store: NoticeStore; render: RenderMessage },
  input: z.input<typeof VerifyInput>,
): Promise<VerifyResult> {
  const parsed = VerifyInput.safeParse(input);
  if (!parsed.success) throw new NotifyError('INVALID_INPUT');
  const { user_id, text, input_mode } = parsed.data;
  const codes = codesIn(text, input_mode);
  const own = codes.length === 0 ? [] : await deps.store.findByCodes(user_id, codes);
  const { verdict, notification } = decide(text, own.filter((n) => n.user_id === user_id), deps.render, input_mode);
  // Se registra antes de responder: si el límite se agotó, no se revela el veredicto.
  const rec = await deps.store.recordVerification({
    user_id,
    input_sha256: createHash('sha256').update(text).digest('hex'),
    input_len: text.length,
    verdict,
    matched_notification_id: notification?.id ?? null,
  });
  if (!rec.ok) throw new NotifyError(rec.error);
  return {
    verification_id: rec.id,
    verdict,
    message_id: VERDICT_MESSAGE[verdict],
    fields: verdict === 'genuine' && notification ? { sent_at: notification.sent_at } : {},
    ...(notification ? { notification_id: notification.id } : {}),
  };
}
