import { z } from 'zod';

const blank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optional = z.preprocess(blank, z.string().trim().min(1).optional());

const AiEnv = z.object({
  ANTHROPIC_API_KEY: optional,
  ANTHROPIC_MODEL: optional,
  AI_CACHE_MODE: z.preprocess(blank, z.enum(['read', 'record', 'off']).default('read')),
  AI_CACHE_DIR: optional,
  DEMO_MODE: z.preprocess(blank, z.literal('seed').optional()),
});

export interface AiConfig {
  /** Siempre desde ANTHROPIC_MODEL: no hay modelo por defecto en el código. */
  model: string | null;
  apiKey: string | null;
  cacheMode: 'read' | 'record' | 'off';
  cacheDir: string | null;
  demoSeed: boolean;
}

export function loadAiConfig(env: Record<string, string | undefined> = process.env): AiConfig {
  const e = AiEnv.parse(env);
  return {
    model: e.ANTHROPIC_MODEL ?? null,
    apiKey: e.ANTHROPIC_API_KEY ?? null,
    cacheMode: e.AI_CACHE_MODE,
    cacheDir: e.AI_CACHE_DIR ?? null,
    demoSeed: e.DEMO_MODE === 'seed',
  };
}
