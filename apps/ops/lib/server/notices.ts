import 'server-only';
import { createHash } from 'node:crypto';
import { Uuid } from '@plata-clara/core';
import { catalogRenderer, createNotifier, PostgresNoticeStore, seedWelcomeNotices, type NoticeStore } from '@plata-clara/notify';
import { consoleSql, logNotice } from './console-db';

const secret = () => {
  const s = process.env['NOTICE_HMAC_SECRET'];
  if (!s) throw new Error('NOTICE_HMAC_SECRET');
  return s;
};

const RELEASED = 'MSG_CASE_RELEASED';

/** Id derivado del caso: reintentar choca con la clave primaria y no duplica el aviso. */
export function releaseNoticeId(caseId: string): string {
  const h = createHash('sha256').update(`case-released|${caseId.toLowerCase()}`).digest('hex');
  return Uuid.parse(`${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`);
}

export interface ReleaseNotice {
  caseId: string;
  holdId: string;
  userId: string;
  elapsedMinutes: number;
}

async function deliver(c: ReleaseNotice): Promise<void> {
  const base = new PostgresNoticeStore(consoleSql());
  let duplicate = false;
  const store: NoticeStore = {
    insert: async (n) => {
      const r = await base.insert(n);
      duplicate = !r.ok && r.error === 'DUPLICATE';
      return r;
    },
    findByCodes: (u, codes) => base.findByCodes(u, codes),
    list: (u) => base.list(u),
    recordVerification: (v) => base.recordVerification(v),
    recordFlags: (u, v, f) => base.recordFlags(u, v, f),
  };
  try {
    await createNotifier({ store, render: catalogRenderer, secret: secret(), newId: () => releaseNoticeId(c.caseId) }).send({
      user_id: c.userId,
      message_id: RELEASED,
      fields: { elapsed: c.elapsedMinutes },
      channels: ['in_app', 'push', 'sms'],
      related_entity: { type: 'hold', id: c.holdId },
    });
  } catch (e) {
    if (!duplicate) throw e;
  }
}

const name = (e: unknown) => (e instanceof Error ? e.name : 'desconocido');

/**
 * Aviso de liberación (F3 §6, paso 5). El push lo arma packages/notify con texto genérico. La plata ya se liberó: un
 * fallo se reintenta una vez y queda en el rastro del caso, pero nunca lanza ni deshace la decisión.
 */
export async function noticeReleased(c: ReleaseNotice): Promise<boolean> {
  let sent = false;
  for (let i = 0; i < 2 && !sent; i++) {
    try {
      await deliver(c);
      sent = true;
    } catch (e) {
      console.error('[ops] aviso no enviado:', name(e));
    }
  }
  try {
    await logNotice(c.caseId, RELEASED, sent);
  } catch (e) {
    console.error('[ops] aviso sin registrar:', name(e));
  }
  return sent;
}

export async function welcomeNotices(): Promise<void> {
  try {
    await seedWelcomeNotices(consoleSql(), secret());
  } catch (e) {
    console.error('[ops] avisos de bienvenida no sembrados:', name(e));
  }
}
