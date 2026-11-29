import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { COOKIE_OPTIONS } from './cookies';
import { serverEnv } from './env';

/** Cliente con la sesión del analista: todas las lecturas pasan por RLS. */
export async function supabaseServer() {
  const jar = await cookies();
  const env = serverEnv();
  return createServerClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Un Server Component no puede escribir cookies; las renueva proxy.ts.
        }
      },
    },
  });
}
export type Supabase = Awaited<ReturnType<typeof supabaseServer>>;
