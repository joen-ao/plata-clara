import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { Uuid } from '@plata-clara/core';
import { serverEnv } from '../server/env';
import { MobileHttpError } from './errors';

const makeClient = (token: string) => {
  const env = serverEnv();
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
};
/** Cliente con el JWT de la usuaria: todo lo que lee o escribe pasa por RLS. */
export type UserDb = ReturnType<typeof makeClient>;

export interface MobileUser {
  /** Única fuente de `user_ref`. */
  id: string;
  db: UserDb;
}

const Profile = z.object({ id: Uuid, is_synthetic: z.literal(true) });

/** `getUser(token)` pregunta al servidor de Auth: el token no se cree por sí solo. */
export async function requireUser(req: Request): Promise<MobileUser> {
  const token = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) throw new MobileHttpError(401);
  const db = makeClient(token);
  const { data, error } = await db.auth.getUser(token);
  if (error && (error.status === undefined || error.status === 0 || error.status >= 500)) throw new MobileHttpError(503);
  if (error || !data.user) throw new MobileHttpError(401);
  // Las políticas de analista dejan leer a todas: su sesión no entra por aquí.
  if (data.user.app_metadata['role'] === 'analyst') throw new MobileHttpError(403);
  const profile = await db.from('users').select('id, is_synthetic').eq('id', data.user.id).maybeSingle();
  if (profile.error) throw new MobileHttpError(500);
  if (!Profile.safeParse(profile.data).success) throw new MobileHttpError(403);
  return { id: data.user.id, db };
}
