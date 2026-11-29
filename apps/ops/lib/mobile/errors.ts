import type { MobileRes } from '@plata-clara/core';

type ErrorId = MobileRes<'MobileError'>['error'];

/** Único error que sale hacia la app: un estado HTTP y un id del catálogo. Nunca un detalle. */
export class MobileHttpError extends Error {
  constructor(
    readonly status: number,
    readonly error: ErrorId = 'MSG_GENERIC_ERROR',
  ) {
    super(String(status));
    this.name = 'MobileHttpError';
  }
}
export const notFound = () => new MobileHttpError(404);
export const badRequest = () => new MobileHttpError(400);
export const conflict = (error: ErrorId = 'MSG_GENERIC_ERROR') => new MobileHttpError(409, error);

