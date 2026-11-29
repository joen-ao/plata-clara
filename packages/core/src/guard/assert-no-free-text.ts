import type { z } from 'zod';
import { markOf } from './user-data';

type AnySchema = z.core.$ZodType;

export class FreeTextError extends Error {
  constructor(readonly paths: readonly string[]) {
    super(`Texto libre en un esquema de usuaria: ${paths.join(', ')}`);
    this.name = 'FreeTextError';
  }
}

/** Formatos cerrados: no pueden transportar una frase. */
const CLOSED_FORMATS = new Set(['uuid', 'guid', 'date', 'datetime', 'time', 'duration']);

/** Una expresión que acepta alguna de estas frases no restringe nada (`.*`, o un patrón sin anclas). */
const CANARIES = [
  'Hola, esta es una frase cualquiera',
  'Hola esta es una frase',
  'no es',
  'Nota 2026-11 de MANGO-42 el 2026-12-01T10:00:00Z para ABC, MX y 12345',
  'frase con ñ; símbolos: (a) $1.000,00 #x',
  'frase\nen dos renglones',
];
const restricts = (pattern: RegExp) => {
  const re = new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, ''));
  return !CANARIES.some((c) => re.test(c));
};

const isSentence = (v: unknown) => typeof v === 'string' && /\s/.test(v);

const stringIsClosed = (schema: z.core.$ZodString): boolean => {
  const def = schema._zod.def as z.core.$ZodStringDef & { format?: string; pattern?: RegExp };
  if (def.format !== undefined && CLOSED_FORMATS.has(def.format)) return true;
  if (def.format === 'regex' && def.pattern && restricts(def.pattern)) return true;
  return (def.checks ?? []).some((check) => {
    const c = check._zod.def as { format?: string; pattern?: RegExp };
    return c.format === 'regex' && c.pattern !== undefined && restricts(c.pattern);
  });
};

/** Rutas con texto libre. Lo que no se reconoce cuenta como texto libre. */
export const findFreeText = (root: AnySchema): string[] => {
  const found: string[] = [];
  const seen = new Set<AnySchema>();

  const walk = (schema: AnySchema, path: string): void => {
    if (markOf(schema) !== undefined) return;
    if (seen.has(schema)) return;
    seen.add(schema);
    // La unión discriminada por `type` de todos los esquemas de Zod 4.
    const s = schema as z.core.$ZodTypes;
    const def = s._zod.def;
    switch (def.type) {
      case 'number':
      case 'boolean':
      case 'bigint':
      case 'null':
      case 'undefined':
      case 'void':
      case 'never':
      case 'nan':
      case 'date':
      case 'success':
        return;
      case 'string':
        if (!stringIsClosed(schema as z.core.$ZodString)) found.push(path);
        return;
      case 'enum':
        if (Object.values(def.entries).some(isSentence)) found.push(path);
        return;
      case 'literal':
        if (def.values.some(isSentence)) found.push(path);
        return;
      case 'object':
        for (const [key, child] of Object.entries(def.shape)) walk(child, `${path}.${key}`);
        if (def.catchall) walk(def.catchall, `${path}.*`);
        return;
      case 'array':
        return walk(def.element, `${path}[]`);
      case 'tuple':
        def.items.forEach((item, i) => walk(item, `${path}[${i}]`));
        if (def.rest) walk(def.rest, `${path}[...]`);
        return;
      case 'record':
      case 'map':
        walk(def.keyType, `${path}{key}`);
        walk(def.valueType, `${path}{}`);
        return;
      case 'set':
        return walk(def.valueType, `${path}{}`);
      case 'union':
        def.options.forEach((o, i) => walk(o, `${path}|${i}`));
        return;
      case 'intersection':
        walk(def.left, path);
        walk(def.right, path);
        return;
      case 'optional':
      case 'nullable':
      case 'nonoptional':
      case 'readonly':
      case 'default':
      case 'prefault':
      case 'catch':
      case 'promise':
        return walk(def.innerType, path);
      case 'lazy':
        return walk(def.getter(), path);
      case 'pipe':
        // Lo que viaja es la salida.
        return walk(def.out, path);
      default:
        // any, unknown, transform, custom, file, template_literal, symbol, function…
        found.push(`${path} (${(def as { type: string }).type})`);
    }
  };

  walk(root, '$');
  return found;
};

/** Lanza si el esquema de una respuesta a la app admite texto que no es del catálogo ni de la usuaria. */
export const assertNoFreeText = (schema: AnySchema): void => {
  const paths = findFreeText(schema);
  if (paths.length > 0) throw new FreeTextError(paths);
};
