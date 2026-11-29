import { Uuid } from '@plata-clara/core';

/** La API devuelve como mucho 50 movimientos: con esto sobra y el archivo no crece. */
export const ANSWERED_MAX = 100;

export const parseAnswered = (raw: string | null): readonly string[] => (raw ?? '').split(',').filter((x) => Uuid.safeParse(x).success).slice(-ANSWERED_MAX);
export const withAnswer = (list: readonly string[], id: string): readonly string[] => [...list.filter((x) => x !== id), id].slice(-ANSWERED_MAX);

interface Storage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

/** Pagos que cada persona ya respondió. Solo guarda identificadores, separados por usuaria. */
export const createAnswered = (storage: Storage) => {
  const keyOf = (userId: string) => `plataclara.answered.${userId}`;
  const lists = new Map<string, readonly string[]>();
  const loading = new Map<string, Promise<void>>();
  const listeners = new Set<() => void>();
  const put = (userId: string, list: readonly string[]) => {
    lists.set(userId, list);
    listeners.forEach((fn) => fn());
  };
  const load = (userId: string): Promise<void> => {
    const started = loading.get(userId);
    if (started) return started;
    const job = storage.getItem(keyOf(userId)).then(
      (raw) => put(userId, parseAnswered(raw)),
      () => put(userId, []),
    );
    loading.set(userId, job);
    return job;
  };
  return {
    load,
    /** Null mientras se lee del celular. */
    get: (userId: string): readonly string[] | null => lists.get(userId) ?? null,
    add: async (userId: string, movementId: string): Promise<void> => {
      await load(userId);
      const next = withAnswer(lists.get(userId) ?? [], movementId);
      put(userId, next);
      // Si el celular no lo guarda, vale al menos por esta sesión.
      await storage.setItem(keyOf(userId), next.join(',')).catch(() => undefined);
    },
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
};
