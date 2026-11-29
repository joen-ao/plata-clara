import { z } from 'zod';

export const ScriptEnv = z.object({
  DATABASE_URL: z.string().min(1),
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  DEMO_USER_PASSWORD: z.string().min(12),
  DEMO_ANALYST_PASSWORD: z.string().min(12),
  BELO_ADAPTER: z.literal('mock'),
  DEMO_MODE: z.literal('seed'),
});

export const ROLE_URLS = {
  pc_belo_mock: 'BELO_MOCK_DATABASE_URL',
  pc_console: 'CONSOLE_DATABASE_URL',
  pc_compliance: 'COMPLIANCE_DATABASE_URL',
  pc_user_agent: 'USER_AGENT_DATABASE_URL',
} as const;

export function loadEnv<T>(schema: z.ZodType<T>): T {
  const r = schema.safeParse(process.env);
  if (r.success) return r.data;
  // Solo nombres de variables, nunca valores.
  const names = r.error.issues.map((i) => i.path.join('.')).join(', ');
  throw new Error(`Faltan o son inválidas en .env.local: ${names}`);
}
