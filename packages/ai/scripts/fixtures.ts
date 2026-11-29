/** Escribe en `packages/ai/cache` las entradas `fixture` (a mano, sin modelo) del guion de demo. */
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CASES, DECLARATIONS, EXTRACTIONS, SMS_FLAGS, locate } from '../fixtures/demo';
import { CacheEntry, entryKey, fileStore, resolveCacheDir } from '../src/cache';
import { CASE_SUMMARY, CaseInput } from '../src/case-summary';
import { DECLARE } from '../src/declare';
import { EXTRACT } from '../src/extract';
import { SCAM_FLAGS } from '../src/scam-flags';
import { canonicalizeIds, normalizeText, sha256 } from '../src/text';
import { AiTask } from '../src/types';
import { readBytes, readLines } from './inputs';

type Def = { task: AiTask; promptVersion: string; schema: { parse(v: unknown): unknown } };

const entry = (def: Def, inputHash: string, rawSha256: string, text: string | null, output: unknown): CacheEntry => ({
  schema: 1,
  origin: 'fixture',
  model: null,
  task: def.task,
  prompt_version: def.promptVersion,
  input_hash: inputHash,
  raw_sha256: rawSha256,
  text,
  output: def.schema.parse(output),
});

const fromText = (def: Def, raw: string, output: unknown) => {
  const text = normalizeText(raw);
  return entry(def, sha256(text), sha256(raw), text, output);
};

export function buildFixtures(): CacheEntry[] {
  return [
    ...EXTRACTIONS.flatMap(({ files, output }) =>
      files.map((file) => {
        const hash = sha256(readBytes(file));
        return entry(EXTRACT, hash, hash, null, output);
      }),
    ),
    ...readLines('voice/hermano-luis.txt').map((line, i) => fromText(DECLARE, line, DECLARATIONS[i])),
    ...Object.entries(SMS_FLAGS).map(([file, flags]) => {
      const [text = ''] = readLines(file);
      return fromText(SCAM_FLAGS, text, { flags: locate(text, flags) });
    }),
    ...CASES.map(({ input, output }) => {
      const hash = sha256(canonicalizeIds(CaseInput.parse(input)));
      return entry(CASE_SUMMARY, hash, hash, null, output);
    }),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = resolveCacheDir(process.env['AI_CACHE_DIR'] || null);
  // Se rehacen las fixture; las grabadas no se tocan.
  for (const task of AiTask.options) {
    const folder = path.join(dir, task);
    const names = existsSync(folder) ? readdirSync(folder) : [];
    for (const name of names) {
      const file = path.join(folder, name);
      const parsed = CacheEntry.safeParse(JSON.parse(readFileSync(file, 'utf8')));
      if (parsed.success && parsed.data.origin === 'fixture') rmSync(file);
    }
  }
  const store = fileStore(dir);
  const entries = buildFixtures();
  for (const e of entries) await store.put(e.task, entryKey(e), e);
  console.log(`${entries.length} entradas fixture en ${dir}`);
}
