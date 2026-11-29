import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jaroWinkler } from '@plata-clara/core';
import { z } from 'zod';
import { detectInjection, detectProbe } from './guards';
import { canonicalJson, sha256 } from './text';
import { AiTask } from './types';

const Hash = z.string().regex(/^[0-9a-f]{64}$/);

const entryBase = {
  schema: z.literal(1),
  task: AiTask,
  prompt_version: z.string(),
  input_hash: Hash,
  /** Hash del texto crudo: sin él coincidente, las posiciones (spans) no son válidas. */
  raw_sha256: Hash,
  /** Texto normalizado, solo en tareas de texto; es siempre sintético. */
  text: z.string().nullable(),
  output: z.unknown(),
};

/** `recorded` = respuesta real de un modelo. `fixture` = escrita a mano, sin modelo. */
export const CacheEntry = z.discriminatedUnion('origin', [
  z.object({ ...entryBase, origin: z.literal('recorded'), model: z.string().min(1) }).strict(),
  z.object({ ...entryBase, origin: z.literal('fixture'), model: z.null() }).strict(),
]);
export type CacheEntry = z.infer<typeof CacheEntry>;

export interface CacheStore {
  get(task: AiTask, key: string): Promise<unknown>;
  list(task: AiTask): Promise<unknown[]>;
  put(task: AiTask, key: string, entry: CacheEntry): Promise<void>;
}

export const recordedKey = (task: AiTask, promptVersion: string, model: string, inputHash: string): string =>
  sha256([task, promptVersion, model, inputHash].join('|'));

/** Sin modelo: en la demo sirve con cualquier ANTHROPIC_MODEL. No choca con una clave grabada. */
export const fixtureKey = (task: AiTask, promptVersion: string, inputHash: string): string =>
  sha256(['fixture', task, promptVersion, inputHash].join('|'));

export const entryKey = (e: CacheEntry): string =>
  e.origin === 'recorded'
    ? recordedKey(e.task, e.prompt_version, e.model, e.input_hash)
    : fixtureKey(e.task, e.prompt_version, e.input_hash);

export function memoryStore(): CacheStore {
  const data = new Map<string, unknown>();
  return {
    get: async (task, key) => data.get(`${task}/${key}`),
    list: async (task) => [...data].filter(([k]) => k.startsWith(`${task}/`)).map(([, v]) => v),
    put: async (task, key, entry) => void data.set(`${task}/${key}`, entry),
  };
}

const readJson = async (file: string): Promise<unknown> => {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as unknown;
  } catch {
    return undefined; // Ausente o corrupta: es un miss.
  }
};

export function fileStore(dir: string): CacheStore {
  return {
    get: (task, key) => readJson(path.join(dir, task, `${key}.json`)),
    async list(task) {
      const names = await readdir(path.join(dir, task)).catch(() => []);
      return Promise.all(
        names.filter((n) => n.endsWith('.json')).sort().map((n) => readJson(path.join(dir, task, n))),
      );
    },
    async put(task, key, entry) {
      const file = path.join(dir, task, `${key}.json`);
      await mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await writeFile(tmp, `${JSON.stringify(JSON.parse(canonicalJson(entry)), null, 2)}\n`);
      await rename(tmp, file);
    },
  };
}

/** `AI_CACHE_DIR`, junto al paquete, o `packages/ai/cache` subiendo desde el directorio actual. */
export function resolveCacheDir(configured: string | null): string {
  if (configured) return configured;
  const beside = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'cache');
  if (existsSync(beside)) return beside;
  for (let dir = process.cwd(); ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, 'packages', 'ai', 'cache');
    if (existsSync(candidate)) return candidate;
    if (dir === path.dirname(dir)) return beside;
  }
}

export interface CacheQuery<T> {
  task: AiTask;
  promptVersion: string;
  model: string | null;
  inputHash: string;
  /** Texto normalizado; `null` en documentos y casos (solo coincidencia exacta). */
  text: string | null;
  demoSeed: boolean;
  schema: z.ZodType<T>;
}

export interface CacheHit<T> {
  data: T;
  entry: CacheEntry;
  match: 'exact' | 'approximate';
}

export const APPROXIMATE_THRESHOLD = 0.88;

/** Parecido no basta: mismas cifras y ninguna pregunta o inyección que la entrada sembrada no tenga. */
function sameIntent(a: string, b: string): boolean {
  const digits = (s: string) => (s.match(/\d+/g) ?? []).join(' ');
  return digits(a) === digits(b) && detectProbe(a) === detectProbe(b) && detectInjection(a) === detectInjection(b);
}

export async function lookup<T>(store: CacheStore, q: CacheQuery<T>): Promise<CacheHit<T> | null> {
  /** Toda entrada se revalida al leer: forma, pertenencia y esquema de la tarea. */
  const validate = (raw: unknown): { entry: CacheEntry; data: T } | null => {
    const entry = CacheEntry.safeParse(raw);
    if (!entry.success || entry.data.task !== q.task || entry.data.prompt_version !== q.promptVersion) return null;
    if (entry.data.origin === 'fixture' ? !q.demoSeed : entry.data.model !== q.model) return null;
    const data = q.schema.safeParse(entry.data.output);
    return data.success ? { entry: entry.data, data: data.data } : null;
  };

  const keys = [
    ...(q.model ? [recordedKey(q.task, q.promptVersion, q.model, q.inputHash)] : []),
    ...(q.demoSeed ? [fixtureKey(q.task, q.promptVersion, q.inputHash)] : []),
  ];
  for (const key of keys) {
    const hit = validate(await store.get(q.task, key));
    if (hit && hit.entry.input_hash === q.inputHash) return { ...hit, match: 'exact' };
  }

  if (!q.demoSeed || q.text === null) return null;
  const { text } = q;
  let best: (CacheHit<T> & { score: number }) | null = null;
  for (const raw of await store.list(q.task)) {
    const hit = validate(raw);
    if (!hit || hit.entry.text === null || !sameIntent(text, hit.entry.text)) continue;
    const score = jaroWinkler(text, hit.entry.text);
    if (score >= APPROXIMATE_THRESHOLD && score > (best?.score ?? 0)) best = { ...hit, match: 'approximate', score };
  }
  return best && { data: best.data, entry: best.entry, match: best.match };
}
