import { z } from 'zod';
import type { DocRequirement } from '../schemas/holds';
import type { HoldStatus } from '../schemas/enums';
import { FIELD_SCHEMAS, FORMATTERS, type Channel, type FieldType, type FieldValues } from './fields';
import { catalog } from './generated';

type Messages = typeof catalog.messages;
export type CatalogId = keyof Messages;

const CATALOG_IDS = Object.keys(catalog.messages) as [CatalogId, ...CatalogId[]];
export const CatalogIdSchema = z.enum(CATALOG_IDS);

type Declared<I extends CatalogId> = Messages[I]['fields'];
/** Campos exactos de un mensaje; los que no tienen campos solo aceptan `{}`. */
export type FieldsOf<I extends CatalogId> = I extends CatalogId
  ? keyof Declared<I> extends never
    ? Record<string, never>
    : { [K in keyof Declared<I>]: Declared<I>[K] extends FieldType ? FieldValues[Declared<I>[K]] : never }
  : never;

export class CatalogError extends Error {
  constructor(
    readonly code: 'UNKNOWN_ID' | 'UNDECLARED_FIELD' | 'INVALID_FIELD' | 'CHANNEL_NOT_ALLOWED',
    detail: string,
  ) {
    super(`${code}: ${detail}`);
    this.name = 'CatalogError';
  }
}

interface MessageDef {
  readonly text: string;
  readonly fields: Readonly<Record<string, FieldType>>;
  readonly channels: readonly Channel[];
}

const definitionOf = (id: string): MessageDef => {
  const parsed = CatalogIdSchema.safeParse(id);
  if (!parsed.success) throw new CatalogError('UNKNOWN_ID', String(id).slice(0, 60));
  return catalog.messages[parsed.data];
};

const formatField = (type: FieldType, raw: unknown, where: string, channel: Channel): string => {
  const parsed = FIELD_SCHEMAS[type].safeParse(raw);
  // El valor no va en el error: puede ser un dato personal.
  if (!parsed.success) throw new CatalogError('INVALID_FIELD', where);
  if (type === 'doc_ref') {
    const doc = parsed.data as DocRequirement;
    return renderUnknown(doc.doc_id, doc.fields, channel);
  }
  return (FORMATTERS[type] as (v: unknown) => string)(parsed.data);
};

const renderUnknown = (id: string, fields: Readonly<Record<string, unknown>>, channel: Channel): string => {
  const def = definitionOf(id);
  if (!def.channels.includes(channel)) throw new CatalogError('CHANNEL_NOT_ALLOWED', `${id} en ${channel}`);
  const declared = Object.keys(def.fields);
  for (const key of Object.keys(fields)) {
    if (!declared.includes(key)) throw new CatalogError('UNDECLARED_FIELD', `${id}.${key}`);
  }
  const values = new Map(
    Object.entries(def.fields).map(([key, type]) => [
      key,
      formatField(type, Object.hasOwn(fields, key) ? fields[key] : undefined, `${id}.${key}`, channel),
    ]),
  );
  // Un solo reemplazo: un valor que contenga "{x}" no se vuelve a interpretar.
  return def.text.replace(/\{([a-z0-9_]+)\}/g, (_, key: string) => values.get(key) ?? '');
};

/** Única forma de producir texto para la usuaria. Sin `channel` se asume `in_app`. */
export const renderMessage = <I extends CatalogId>(id: I, fields: FieldsOf<I>, opts?: { channel?: Channel }): string =>
  renderUnknown(id, fields as unknown as Record<string, unknown>, opts?.channel ?? 'in_app');

/** `{ message_id, fields }` de la API: el catálogo valida los campos, no hay texto libre. */
export const RenderedMessage = z
  .object({ message_id: CatalogIdSchema, fields: z.record(z.string(), z.unknown()) })
  .strict()
  .superRefine((msg, ctx) => {
    try {
      const channel = definitionOf(msg.message_id).channels[0] ?? 'in_app';
      renderUnknown(msg.message_id, msg.fields, channel);
    } catch (e) {
      ctx.addIssue({ code: 'custom', path: ['fields'], message: e instanceof CatalogError ? e.message : 'inválido' });
    }
  });
export type RenderedMessage = z.infer<typeof RenderedMessage>;

/** Construye un mensaje tipado para la API; lanza si los campos no son válidos. */
export const message = <I extends CatalogId>(id: I, fields: FieldsOf<I>): RenderedMessage =>
  RenderedMessage.parse({ message_id: id, fields });

/** Texto de un mensaje recibido por la red (la app móvil). */
export const renderReceived = (msg: RenderedMessage, opts?: { channel?: Channel }): string =>
  renderUnknown(msg.message_id, msg.fields, opts?.channel ?? 'in_app');

/** Etiqueta de cada estado de retención; `more_info` se pinta con MSG_CASE_MISSING_ITEM y su documento. */
export const HOLD_STATUS_MESSAGE = {
  awaiting_docs: 'MSG_CASE_STEP_AWAITING_DOCS',
  submitted: 'MSG_CASE_STEP_SUBMITTED',
  in_review: 'MSG_CASE_STEP_IN_REVIEW',
  more_info: 'MSG_CASE_MISSING_ITEM',
  released: 'MSG_CASE_STEP_RELEASED',
  rejected: 'MSG_CASE_STEP_REJECTED',
} as const satisfies Record<HoldStatus, CatalogId>;
