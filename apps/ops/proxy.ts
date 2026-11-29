import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isAnalystClaims } from './lib/server/roles';
import { COOKIE_OPTIONS } from './lib/server/cookies';

/**
 * Puerta de la consola: exige claims VERIFICADOS con app_metadata.role = 'analyst'.
 * Es la primera barrera, no la única: cada página y cada route handler lo comprueba otra vez.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env['SUPABASE_URL'] ?? '', process.env['SUPABASE_ANON_KEY'] ?? '', {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
      },
    },
  });
  const { data, error } = await supabase.auth.getClaims();
  const claims = error ? null : (data?.claims ?? null);
  if (isAnalystClaims(claims)) return response;

  if (request.nextUrl.pathname.startsWith('/api/')) {
    return claims
      ? NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
      : NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = { matcher: ['/', '/casos/:path*', '/expedientes/:path*', '/demo/:path*', '/api/console/:path*'] };
