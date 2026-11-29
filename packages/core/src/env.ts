import { z } from 'zod';

const emptyToUndefined = (v: unknown) => (v === '' ? undefined : v);

/** Configuración que decide si la plataforma puede arrancar. */
export const PlatformEnv = z
  .object({
    BELO_ADAPTER: z.preprocess(emptyToUndefined, z.enum(['mock', 'live']).default('mock')),
    DEMO_MODE: z.preprocess(emptyToUndefined, z.literal('seed').optional()),
  })
  .refine((e) => !(e.DEMO_MODE === 'seed' && e.BELO_ADAPTER !== 'mock'), {
    error: 'DEMO_MODE=seed exige BELO_ADAPTER=mock',
  });
export type PlatformEnv = z.infer<typeof PlatformEnv>;

export const parsePlatformEnv = (env: Record<string, string | undefined>): PlatformEnv =>
  PlatformEnv.parse({ BELO_ADAPTER: env['BELO_ADAPTER'], DEMO_MODE: env['DEMO_MODE'] });
