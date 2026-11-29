import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { Uuid } from '@plata-clara/core';
import { WORDLIST_ES } from './wordlist-es';

/** 32 bytes en hex. Vive solo en el servidor. */
export const NoticeSecret = z.string().regex(/^[0-9a-f]{64}$/i, { error: 'NOTICE_HMAC_SECRET debe ser 32 bytes en hex' });

/** Nunca incluye el valor en el error. */
export function noticeSecretFromEnv(env: Record<string, string | undefined>): string {
  const r = NoticeSecret.safeParse(env['NOTICE_HMAC_SECRET']);
  if (!r.success) throw new Error('NOTICE_HMAC_SECRET falta o no son 32 bytes en hex');
  return r.data;
}

/** F4 §5. `attempt` > 0 solo cuando el código ya existe para esa usuaria. */
export function deriveCode(secret: string, userId: string, notificationId: string, attempt = 0): string {
  const base = `${Uuid.parse(userId)}|${Uuid.parse(notificationId)}|v1`;
  const mac = createHmac('sha256', Buffer.from(NoticeSecret.parse(secret), 'hex'))
    .update(attempt === 0 ? base : `${base}|${attempt}`)
    .digest();
  const word = WORDLIST_ES[mac.readUInt16BE(0) % WORDLIST_ES.length] ?? '';
  const num = (mac.readUInt8(2) % 90) + 10;
  return `${word.toUpperCase()}-${num}`;
}
