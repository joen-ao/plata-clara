import { PersonName } from '@plata-clara/core';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { clearDrafts } from './drafts';
import { clearResources } from './resource';
import { supabase } from './supabase';

interface SessionState {
  ready: boolean;
  userId: string | null;
  /** Nombre de pila; null si no se pudo leer. */
  firstName: string | null;
}
const Ctx = createContext<SessionState>({ ready: false, userId: null, firstName: null });
export const useSession = () => use(Ctx);

const readFirstName = async (userId: string): Promise<string | null> => {
  // Fila propia (RLS). El contrato de la API no expone el perfil.
  const { data } = await supabase.from('users').select('display_name').eq('id', userId).maybeSingle();
  const parsed = PersonName.safeParse((data as { display_name?: unknown } | null)?.display_name);
  return parsed.success ? (parsed.data.trim().split(/\s+/)[0] ?? null) : null;
};

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const apply = (id: string | null) => {
      if (!alive) return;
      setUserId((prev) => {
        // Ninguna usuaria ve datos en memoria de otra.
        if (prev !== id) {
          clearResources();
          clearDrafts();
        }
        return id;
      });
      setReady(true);
    };
    supabase.auth.getSession().then(
      ({ data }) => apply(data.session?.user.id ?? null),
      () => apply(null),
    );
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user.id ?? null));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    setFirstName(null);
    if (userId !== null) {
      readFirstName(userId).then(
        (name) => alive && setFirstName(name),
        () => undefined,
      );
    }
    return () => {
      alive = false;
    };
  }, [userId]);

  return <Ctx value={{ ready, userId, firstName }}>{children}</Ctx>;
}

export const signIn = async (email: string, password: string): Promise<boolean> => {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error === null;
};
export const signOut = () => supabase.auth.signOut({ scope: 'local' });
