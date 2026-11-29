'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Sondeo simple (H3.1, respaldo de 2 s). Se detiene con la pestaña oculta y conserva el último dato bueno. */
export function usePoll<T>(initial: T, load: () => Promise<T>, everyMs: number) {
  const [data, setData] = useState(initial);
  const [stale, setStale] = useState(false);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const refresh = useCallback(async () => {
    try {
      setData(await loadRef.current());
      setStale(false);
    } catch {
      setStale(true);
    }
  }, []);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (!document.hidden) await refresh();
      if (alive) timer = setTimeout(() => void tick(), everyMs);
    };
    timer = setTimeout(() => void tick(), everyMs);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [everyMs, refresh]);
  return { data, stale, refresh };
}
