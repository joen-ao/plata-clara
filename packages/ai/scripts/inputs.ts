import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DocKind } from '@plata-clara/core';
import { z } from 'zod';

export const SYNTHETIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../synthetic');

const Manifest = z.object({
  files: z.array(z.object({ path: z.string(), kind: z.string(), mime: z.string(), sha256: z.string().length(64) })),
});
export const manifest = () =>
  Manifest.parse(JSON.parse(readFileSync(path.join(SYNTHETIC, 'manifest.json'), 'utf8'))).files;

export const readBytes = (file: string) => new Uint8Array(readFileSync(path.join(SYNTHETIC, file)));
/** Los .txt terminan en salto de línea; el mensaje es la línea. */
export const readLines = (file: string) =>
  readFileSync(path.join(SYNTHETIC, file), 'utf8').split('\n').filter((l) => l.trim() !== '');

const Mime = z.enum(['application/pdf', 'image/jpeg', 'image/png']);
export const documents = () =>
  manifest()
    .filter((f) => Mime.safeParse(f.mime).success)
    .map((f) => ({ path: f.path, mime: Mime.parse(f.mime), kind: DocKind.parse(f.kind), bytes: readBytes(f.path) }));
