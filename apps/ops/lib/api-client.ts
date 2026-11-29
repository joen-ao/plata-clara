import type { z } from 'zod';
import { ApiErrorBody } from './schemas';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

/** Toda respuesta de la API pasa por Zod antes de llegar a la pantalla. */
export async function api<S extends z.ZodType>(path: string, schema: S, body?: unknown): Promise<z.output<S>> {
  const res = await fetch(path, {
    cache: 'no-store',
    ...(body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ApiErrorBody.safeParse(json);
    const code = parsed.success ? parsed.data.error : 'INTERNAL';
    if (code === 'UNAUTHENTICATED' && typeof window !== 'undefined') window.location.assign('/login');
    throw new ApiError(res.status, code);
  }
  return schema.parse(json);
}
