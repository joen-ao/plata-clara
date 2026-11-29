import { CatalogIdSchema, renderReceived } from '@plata-clara/core';
import type { RenderMessage } from './types';

/** Catálogo real (F6). Lanza con ids, campos o canales no permitidos. */
export const catalogRenderer: RenderMessage = (id, fields, channel) =>
  renderReceived({ message_id: CatalogIdSchema.parse(id), fields: { ...fields } }, { channel });
