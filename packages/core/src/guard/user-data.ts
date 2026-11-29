import { z } from 'zod';
import { RenderedMessage } from '../catalog';
import { DocRequirement } from '../schemas/holds';

/** Registro propio (no el global): marca qué esquemas pueden viajar a la app. */
type Mark = { kind: 'user_data' | 'catalog' };
const marks = z.registry<Mark>();

export const markOf = (schema: z.core.$ZodType): Mark['kind'] | undefined => marks.get(schema)?.kind;

/**
 * Marca una cadena como dato de la usuaria: lo que ella escribió o lo leído de SUS documentos
 * o movimientos. Nunca texto de un modelo ni de la consola.
 */
export const markUserData = <T extends z.ZodString>(schema: T): T => {
  marks.add(schema, { kind: 'user_data' });
  return schema;
};

export const userData = (max = 200) => markUserData(z.string().max(max)).brand<'UserData'>();
export const UserData = userData();
export type UserData = z.infer<typeof UserData>;

marks.add(RenderedMessage, { kind: 'catalog' });
// `payer_name` de los documentos requeridos es dato del movimiento de la usuaria.
// Invoice y contract comparten la misma instancia de esquema.
for (const option of DocRequirement.options) {
  const shape: Readonly<Record<string, z.ZodType>> = option.shape.fields.shape;
  if (shape['payer_name'] instanceof z.ZodString) markUserData(shape['payer_name']);
}
