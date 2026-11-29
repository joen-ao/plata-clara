import { CatalogError, renderMessage, type CatalogId, type FieldsOf } from '@plata-clara/core';

type Args<I extends CatalogId> = FieldsOf<I> extends Record<string, never> ? [] : [fields: FieldsOf<I>];

/** Atajo del catálogo: única fuente de textos de la app. */
export const t = <I extends CatalogId>(id: I, ...args: Args<I>): string => renderMessage(id, (args[0] ?? {}) as FieldsOf<I>);

/** Para nombres que vienen de documentos o movimientos: si el catálogo no los acepta, usa el texto neutro. */
export const tOr = <I extends CatalogId>(id: I, fields: FieldsOf<I>, fallback: string): string => {
  try {
    return renderMessage(id, fields);
  } catch (e) {
    if (e instanceof CatalogError) return fallback;
    throw e;
  }
};
