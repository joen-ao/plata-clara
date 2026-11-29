import 'server-only';
import { corsHeaders, preflight } from '../mobile/handler';
import { isDemo } from './demo';
import { handle } from './http';

/** /api/demo/*: la llama la consola y también Expo web en desarrollo (CORS solo local, nunca con credenciales). */
export async function demoRoute(req: Request, fn: () => Promise<Response>): Promise<Response> {
  const res = await handle(fn);
  for (const [k, v] of Object.entries(corsHeaders(req))) res.headers.set(k, v);
  res.headers.append('vary', 'Origin');
  return res;
}

export const demoPreflight = (req: Request): Response => (isDemo() ? preflight(req) : new Response(null, { status: 404 }));
