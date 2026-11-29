import 'server-only';
import { createHash } from 'node:crypto';
import { matchPayer, PersonName, Uuid } from '@plata-clara/core';
import { catalogRenderer, createNotifier, noticeSecretFromEnv, NotifyError, PostgresNoticeStore, type NoticeStore, type PushSender } from '@plata-clara/notify';
import { beloPort } from '../server/belo';
import { consoleSql } from '../server/console-db';
import { trustedContactNames } from './console-fns';

/** Id de aviso derivado del movimiento: repetir el evento choca con la clave primaria y no duplica. */
export function payerNoticeId(movementId: string): string {
  const h = createHash('sha256').update(`payer-unexpected|${movementId.toLowerCase()}`).digest('hex');
  return Uuid.parse(`${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`);
}

export type IncomingOutcome = 'known' | 'notified' | 'already_notified' | 'skipped';

/**
 * Entró un pago (F1 H1.4). Lo llama /api/demo/events después de insertar el movimiento. Compara el nombre con el
 * expediente de la usuaria, en código y sin IA, y como mucho deja un aviso. No bloquea ni mueve nada.
 */
export async function onIncomingMovement(userId: string, movementId: string, push?: PushSender): Promise<IncomingOutcome> {
  const tx = await beloPort().getTransaction(Uuid.parse(userId), Uuid.parse(movementId));
  if (tx.direction !== 'in') return 'skipped';
  if (matchPayer(tx.counterparty_name, await trustedContactNames(userId)) !== null) return 'known';
  // El catálogo no muestra cualquier cadena como nombre; sin nombre no hay aviso que enviar.
  const name = PersonName.safeParse(tx.counterparty_name.trim().slice(0, 80));
  if (!name.success) return 'skipped';

  const base = new PostgresNoticeStore(consoleSql());
  let duplicate = false;
  const store: NoticeStore = {
    insert: async (n) => {
      const r = await base.insert(n);
      duplicate = !r.ok && r.error === 'DUPLICATE';
      return r;
    },
    findByCodes: (u, c) => base.findByCodes(u, c),
    list: (u) => base.list(u),
    recordVerification: (v) => base.recordVerification(v),
    recordFlags: (u, v, f) => base.recordFlags(u, v, f),
  };
  try {
    await createNotifier({
      store,
      render: catalogRenderer,
      secret: noticeSecretFromEnv(process.env),
      newId: () => payerNoticeId(movementId),
      ...(push ? { push } : {}),
    }).send({
      user_id: userId,
      message_id: 'MSG_PAYER_UNEXPECTED',
      fields: { payer_name: name.data },
      channels: ['in_app', 'push'],
      related_entity: { type: 'movement', id: movementId },
    });
    return 'notified';
  } catch (e) {
    if (duplicate) return 'already_notified';
    // Nombre con forma de enlace o teléfono: el aviso no puede llevarlo.
    if (e instanceof NotifyError && e.code === 'INVALID_INPUT') return 'skipped';
    throw e;
  }
}
