import type { HoldStatus } from '@plata-clara/core';
import { useEffect, useRef, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { api } from './api';
import { isClosed, newlyReleased } from './clock';
import { askNotificationPermission, hapticSuccess, notifyGeneric } from './feedback';
import { LIVE_TOPICS } from './live-topics';
import { invalidate, subscribe } from './resource';
import { useSession } from './session';
import { supabase } from './supabase';

const POLL_MS = 5_000;

/** Realtime solo avisa que algo cambió: el contenido del evento se ignora y se vuelve a pedir a la API. */
export function LiveProvider({ children }: { children: ReactNode }) {
  const { userId } = useSession();
  const statuses = useRef<Map<string, HoldStatus> | null>(null);
  const inProgress = useRef(false);

  useEffect(() => {
    if (userId === null) return;
    let alive = true;
    statuses.current = null;
    inProgress.current = false;
    void askNotificationPermission();

    const check = async () => {
      try {
        const { holds } = await api.holds();
        if (!alive) return;
        const released = newlyReleased(statuses.current, holds);
        statuses.current = new Map(holds.map((h) => [h.id, h.status]));
        inProgress.current = holds.some((h) => !isClosed(h.status));
        if (released.length > 0) {
          void hapticSuccess();
          void notifyGeneric();
          invalidate('money', 'movements', 'notices');
        }
      } catch {
        // La pantalla activa muestra su propio error; aquí se reintenta en la siguiente vuelta.
      }
    };

    const unsubscribe = subscribe(['holds'], () => void check());
    void check();

    const filter = `user_id=eq.${userId}`;
    const channel = supabase
      .channel(`live-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'holds', filter }, () => invalidate(...LIVE_TOPICS.holds))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter }, () => {
        void notifyGeneric();
        invalidate(...LIVE_TOPICS.notifications);
      })
      .subscribe();
    // Canal aparte: si esta tabla no estuviera publicada, las retenciones siguen en vivo.
    const movements = supabase
      .channel(`live-movements-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'movements', filter, select: ['id', 'user_id', 'status'] }, () => invalidate(...LIVE_TOPICS.movements))
      .subscribe();

    const poll = setInterval(() => {
      if (inProgress.current && AppState.currentState !== 'background') invalidate('holds');
    }, POLL_MS);
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') invalidate('holds', 'notices', 'money', 'movements');
    });

    return () => {
      alive = false;
      unsubscribe();
      clearInterval(poll);
      appState.remove();
      void supabase.removeChannel(channel);
      void supabase.removeChannel(movements);
    };
  }, [userId]);

  return children;
}
