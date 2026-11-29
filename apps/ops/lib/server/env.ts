import 'server-only';
import { z } from 'zod';

const ServerEnv = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  CONSOLE_DATABASE_URL: z.string().min(1),
  BELO_MOCK_DATABASE_URL: z.string().min(1),
});

let cached: z.infer<typeof ServerEnv> | undefined;

export function serverEnv(): z.infer<typeof ServerEnv> {
  if (cached) return cached;
  const r = ServerEnv.safeParse(process.env);
  // Solo nombres de variables, nunca valores.
  if (!r.success) throw new Error(`Variables inválidas: ${r.error.issues.map((i) => i.path.join('.')).join(', ')}`);
  cached = r.data;
  return cached;
}
