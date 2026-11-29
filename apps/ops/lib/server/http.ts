import 'server-only';
import { NextResponse } from 'next/server';
import type { z } from 'zod';
import { BeloError, type BeloErrorCode } from '@plata-clara/core';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
    this.name = 'HttpError';
  }
}

const STATUS: Record<BeloErrorCode, number> = {
  NOT_FOUND: 404,
  FORBIDDEN: 403,
  APPROVAL_REQUIRED: 401,
  INVALID_INPUT: 400,
  INVALID_STATE: 409,
  NOT_ENABLED: 501,
  INTERNAL: 500,
};
export const beloHttp = (code: BeloErrorCode) => new HttpError(STATUS[code], code);

const NO_STORE = { 'cache-control': 'no-store' };
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: NO_STORE });

/** Valida también la salida: un campo de más rompe la respuesta en vez de filtrarse. */
export const reply = <S extends z.ZodType>(schema: S, data: z.input<S>) =>
  NextResponse.json(schema.parse(data), { headers: NO_STORE });

export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpError(400, 'INVALID_INPUT');
  return r.data;
}

/**
 * Cuerpo JSON del mismo sitio. Las cookies son SameSite=Lax; esto es defensa adicional contra CSRF. `cookie: false`
 * solo si la petición ya se autenticó con algo que el navegador no manda solo (Bearer o clave de demo).
 */
export async function readBody<S extends z.ZodType>(req: Request, schema: S, { cookie = true } = {}): Promise<z.output<S>> {
  const site = req.headers.get('sec-fetch-site');
  if (cookie && site && site !== 'same-origin' && site !== 'none') throw new HttpError(403, 'FORBIDDEN');
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(400, 'INVALID_INPUT');
  return parse(schema, await req.json().catch(() => undefined));
}

/** Los errores internos no salen: podrían llevar detalles de la base. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return fail(e.status, e.code);
    if (e instanceof BeloError) return fail(STATUS[e.code], e.code);
    console.error('[ops] error interno:', e instanceof Error ? e.name : 'desconocido');
    return fail(500, 'INTERNAL');
  }
}
