import type { CookieOptionsWithName } from '@supabase/ssr';

/** La sesión vive en cookies httpOnly: el navegador no tiene cliente de Supabase. */
export const COOKIE_OPTIONS: CookieOptionsWithName = {
  name: 'pc-console',
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};
