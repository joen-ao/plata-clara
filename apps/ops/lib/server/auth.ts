import 'server-only';
import { redirect } from 'next/navigation';
import { HttpError } from './http';
import { isAnalystClaims } from './roles';
import { supabaseServer, type Supabase } from './supabase';

export interface Analyst {
  id: string;
  email: string;
  db: Supabase;
}

/** `getUser()` pregunta al servidor de Auth: ni la cookie ni el JWT se creen por sí solos. */
async function currentAnalyst(): Promise<Analyst | 'anonymous' | 'forbidden'> {
  const db = await supabaseServer();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) return 'anonymous';
  if (!isAnalystClaims(data.user)) return 'forbidden';
  return { id: data.user.id, email: data.user.email ?? '', db };
}

/** Para route handlers. Cada uno lo llama: no confía en que el proxy haya corrido. */
export async function requireAnalyst(): Promise<Analyst> {
  const a = await currentAnalyst();
  if (a === 'anonymous') throw new HttpError(401, 'UNAUTHENTICATED');
  if (a === 'forbidden') throw new HttpError(403, 'FORBIDDEN');
  return a;
}

/** Para páginas. */
export async function requireAnalystPage(): Promise<Analyst> {
  const a = await currentAnalyst();
  if (typeof a === 'string') redirect('/login');
  return a;
}
