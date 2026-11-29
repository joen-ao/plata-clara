import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { z } from 'zod';
import { Channel, FIELD_SCHEMAS, type FieldType } from '../src/catalog/fields';

export const YAML_PATH = fileURLToPath(new URL('../src/catalog/messages.yaml', import.meta.url));
export const GENERATED_PATH = fileURLToPath(new URL('../src/catalog/generated.ts', import.meta.url));

const fieldTypes = Object.keys(FIELD_SCHEMAS) as [FieldType, ...FieldType[]];

const placeholders = (text: string) => [...text.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);

const Message = z
  .object({
    text: z.string().min(1),
    fields: z.record(z.string().regex(/^[a-z][a-z0-9_]*$/), z.enum(fieldTypes)),
    channels: z.array(Channel).min(1),
    audience: z.enum(['user']),
    owner_feature: z.enum(['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F8']),
  })
  .strict()
  .refine((m) => [...new Set(placeholders(m.text))].sort().join() === Object.keys(m.fields).sort().join(), {
    error: 'los {campos} del texto y los declarados no coinciden',
  });

export const CatalogFile = z
  .object({
    version: z.number().int().positive(),
    approved_by: z.literal('Cumplimiento (simulado para la hackathon)'),
    approved_at: z.iso.date(),
    messages: z.record(z.string().regex(/^(MSG|DOC|HOLD_CAT|FLAG|TIP|CARD|UI)_[A-Z0-9_]+$/), Message),
  })
  .strict();

/** YAML → módulo TS sin dependencias, importable desde React Native y Next. */
export const buildCatalogSource = (yamlText: string): string => {
  const data = CatalogFile.parse(parse(yamlText));
  return [
    '// GENERADO por scripts/codegen-catalog.ts desde messages.yaml. No editar a mano.',
    `export const catalog = ${JSON.stringify(data, null, 2)} as const;`,
    '',
  ].join('\n');
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(GENERATED_PATH, buildCatalogSource(readFileSync(YAML_PATH, 'utf8')));
}
