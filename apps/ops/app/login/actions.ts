'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { isAnalystClaims } from '@/lib/server/roles';
import { supabaseServer } from '@/lib/server/supabase';

const Credentials = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) });
export type LoginState = { error: 'invalid' | 'forbidden' | 'unavailable' | null };

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = Credentials.safeParse({ email: form.get('email'), password: form.get('password') });
  if (!parsed.success) return { error: 'invalid' };
  const db = await supabaseServer();
  const { data, error } = await db.auth.signInWithPassword(parsed.data);
  if (error) return { error: error.status === 400 ? 'invalid' : 'unavailable' };
  if (!isAnalystClaims(data.user)) {
    await db.auth.signOut({ scope: 'local' });
    return { error: 'forbidden' };
  }
  redirect('/casos');
}

export async function signOut(): Promise<void> {
  const db = await supabaseServer();
  await db.auth.signOut({ scope: 'local' });
  redirect('/login');
}
