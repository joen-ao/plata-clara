import 'server-only';
import { MobileHttpError } from '../mobile/errors';
import { requireUser } from '../mobile/session';
import { requireAnalyst } from './auth';
import { isDemo, validDemoKey } from './demo';
import { HttpError } from './http';

/** `userId` solo si llama la app: en ese caso el evento recae sobre ella misma y nadie más. */
export interface DemoCaller {
  by: string;
  /** Sesión por cookie (consola): a esa, y solo a esa, se le aplica la defensa contra CSRF. */
  cookie: boolean;
  userId?: string;
}

/** Puerta de /api/demo/*: no existe sin DEMO_MODE=seed; con él exige la clave, sesión de analista o de usuaria sintética. */
export async function demoCaller(req: Request): Promise<DemoCaller> {
  if (!isDemo()) throw new HttpError(404, 'NOT_FOUND');
  const key = req.headers.get('x-demo-key');
  if (key !== null) {
    if (!validDemoKey(key)) throw new HttpError(403, 'FORBIDDEN');
    return { by: 'demo_key', cookie: false };
  }
  if (req.headers.has('authorization')) {
    try {
      const { id } = await requireUser(req);
      return { by: `user:${id}`, userId: id, cookie: false };
    } catch (e) {
      if (e instanceof MobileHttpError) throw new HttpError(e.status, 'UNAUTHENTICATED');
      throw e;
    }
  }
  return { by: `analyst:${(await requireAnalyst()).id}`, cookie: true };
}
