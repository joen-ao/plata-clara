import 'server-only';
import { z } from 'zod';
import { BeloError, guardResponse, MOBILE_RESPONSES, Uuid, type BeloErrorCode } from '@plata-clara/core';
import { NotifyError, type NotifyErrorCode } from '@plata-clara/notify';
import { logGuardRejection } from './audit';
import { badRequest, MobileHttpError, notFound } from './errors';
import { requireUser, type MobileUser } from './session';

const BELO_STATUS: Record<BeloErrorCode, number> = {
  NOT_FOUND: 404, FORBIDDEN: 404, APPROVAL_REQUIRED: 400, INVALID_INPUT: 400, INVALID_STATE: 409, NOT_ENABLED: 500, INTERNAL: 500,
};
const NOTIFY_STATUS: Record<NotifyErrorCode, number> = { INVALID_INPUT: 400, NOT_FOUND: 404, RATE_LIMITED: 429, INTERNAL: 500 };

const LOCAL = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/;

/** CORS solo para Expo web en desarrollo: origen local contra un servidor local. En la nube no hay CORS. */
export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin');
  if (!origin || !LOCAL.test(origin) || !LOCAL.test(new URL(req.url).origin)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '600',
  };
}
const baseHeaders = (req: Request) => ({ 'cache-control': 'no-store', vary: 'Origin', ...corsHeaders(req) });
export const preflight = (req: Request): Response => new Response(null, { status: 204, headers: baseHeaders(req) });

const MAX_BODY = 32 * 1024;

async function readJson<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw badRequest();
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) throw new MobileHttpError(413);
  const text = await req.text();
  if (text.length > MAX_BODY) throw new MobileHttpError(413);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw badRequest();
  }
  // Postgres no admite NUL en texto; no hay uso legítimo.
  if (JSON.stringify(json ?? null).includes('\\u0000')) throw badRequest();
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw badRequest();
  return parsed.data;
}

function statusOf(e: unknown): MobileHttpError {
  if (e instanceof MobileHttpError) return e;
  if (e instanceof BeloError) return new MobileHttpError(BELO_STATUS[e.code]);
  if (e instanceof NotifyError) return new MobileHttpError(NOTIFY_STATUS[e.code]);
  console.error('[mobile] error interno:', e instanceof Error ? e.name : 'desconocido');
  return new MobileHttpError(500);
}

export const IdParams = z.object({ id: Uuid });

type Ctx = { params: Promise<Record<string, string>> };
type RunCtx<B extends z.ZodType, P extends z.ZodType> = { user: MobileUser; body: z.output<B>; params: z.output<P> };
interface Spec<B extends z.ZodType, P extends z.ZodType, R extends z.ZodType> {
  /** Esquema de respuesta: uno de MOBILE_RESPONSES, uno propio hecho con userFacingResponse, o null (204). */
  res: R | null;
  name: string;
  body?: B;
  params?: P;
  run: (c: RunCtx<B, P>) => Promise<z.input<R> | null>;
}

/**
 * Toda ruta de la app: token verificado → usuaria sintética → entrada Zod → salida por el guard estricto.
 * Una salida inválida es 500 con MSG_GENERIC_ERROR; a audit_log solo van rutas y códigos, sin valores.
 */
export function mobileRouteWith<R extends z.ZodType, B extends z.ZodType = z.ZodUndefined, P extends z.ZodType = z.ZodUndefined>(
  spec: Spec<B, P, R>,
) {
  return async (req: Request, ctx?: Ctx): Promise<Response> => {
    const headers = baseHeaders(req);
    const fail = (e: MobileHttpError) => {
      const body = MOBILE_RESPONSES.MobileError.parse({ error: e.error });
      return Response.json(body, { status: e.status, headers: e.status === 429 ? { ...headers, 'retry-after': '600' } : headers });
    };
    try {
      const user = await requireUser(req);
      const params = spec.params?.safeParse(await ctx?.params);
      // Un id mal formado es lo mismo que un id ajeno.
      if (params && !params.success) throw notFound();
      const body = spec.body ? await readJson(req, spec.body) : undefined;
      const out = await spec.run({ user, body: body as z.output<B>, params: params?.data as z.output<P> });
      if (spec.res === null) return new Response(null, { status: 204, headers });
      const guarded = guardResponse(spec.res, out);
      if (guarded.ok) return Response.json(guarded.data, { headers });
      await logGuardRejection(spec.name, guarded.issues);
      return fail(new MobileHttpError(500));
    } catch (e) {
      return fail(statusOf(e));
    }
  };
}

type Schemas = typeof MOBILE_RESPONSES;
export const mobileRoute = <K extends keyof Schemas, B extends z.ZodType = z.ZodUndefined, P extends z.ZodType = z.ZodUndefined>(
  spec: Omit<Spec<B, P, z.ZodType>, 'res' | 'name' | 'run'> & {
    res: K;
    run: (c: RunCtx<B, P>) => Promise<z.input<Schemas[K]>>;
  },
) => mobileRouteWith<z.ZodType, B, P>({ ...spec, res: MOBILE_RESPONSES[spec.res] as z.ZodType, name: spec.res });
