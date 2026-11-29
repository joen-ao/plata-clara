import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { errorIdOf, type ErrorId } from './api-client';

export type Topic = 'holds' | 'notices' | 'movements' | 'money' | 'sources' | 'demo';

const listeners = new Map<Topic, Set<() => void>>();
const cache = new Map<string, unknown>();

export const subscribe = (topics: readonly Topic[], fn: () => void): (() => void) => {
  for (const topic of topics) {
    const set = listeners.get(topic) ?? new Set();
    set.add(fn);
    listeners.set(topic, set);
  }
  return () => topics.forEach((topic) => listeners.get(topic)?.delete(fn));
};
/** Pide de nuevo por la API todo lo que dependa de esos temas. */
export const invalidate = (...topics: Topic[]): void => {
  const fns = new Set(topics.flatMap((topic) => [...(listeners.get(topic) ?? [])]));
  fns.forEach((fn) => fn());
};
export const clearResources = (): void => cache.clear();

export interface Resource<T> {
  data: T | null;
  error: ErrorId | null;
  loading: boolean;
  refreshing: boolean;
  reload: () => void;
  refresh: () => void;
}

/** Datos de la API con caché en memoria; al fallar en segundo plano conserva lo último visto. */
export const useResource = <T>(key: string, topics: readonly Topic[], fetcher: () => Promise<T>): Resource<T> => {
  const [data, setData] = useState<T | null>(() => (cache.get(key) as T | undefined) ?? null);
  const [error, setError] = useState<ErrorId | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const seq = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const reload = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const next = await fetcherRef.current();
      if (mine !== seq.current) return;
      cache.set(key, next);
      setData(next);
      setError(null);
    } catch (e) {
      if (mine === seq.current) setError(errorIdOf(e));
    } finally {
      if (mine === seq.current) setRefreshing(false);
    }
  }, [key]);

  useFocusEffect(useCallback(() => void reload(), [reload]));
  const topicKey = topics.join();
  useEffect(() => {
    const unsubscribe = subscribe(topicKey.split(',') as Topic[], () => void reload());
    return () => {
      unsubscribe();
      seq.current++;
    };
  }, [topicKey, reload]);

  return {
    data,
    error,
    loading: data === null && error === null,
    refreshing,
    reload: () => {
      setError(null);
      void reload();
    },
    refresh: () => {
      setRefreshing(true);
      void reload();
    },
  };
};
