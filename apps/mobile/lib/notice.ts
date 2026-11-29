import { renderReceived, type mobile } from '@plata-clara/core';
import type { z } from 'zod';

type Notice = z.infer<typeof mobile.NoticePublic>;

/** El aviso ya pasó por el esquema del catálogo al llegar. */
export const noticeText = (notice: Notice): string => renderReceived(notice.message);

/** A dónde lleva un aviso; nunca una dirección recibida por la red. */
export const noticeTarget = (notice: Notice): `/retencion/${string}` | `/avisos/pagador/${string}` | '/mi-plata' | null => {
  const entity = notice.related_entity;
  if (entity === null) return null;
  if (entity.type === 'hold') return `/retencion/${entity.id}`;
  if (entity.type === 'movement') return notice.message.message_id === 'MSG_PAYER_UNEXPECTED' ? `/avisos/pagador/${entity.id}` : null;
  return '/mi-plata';
};
