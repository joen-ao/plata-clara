import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { errorIdOf, type ErrorId } from './api-client';

/** Hora actual que se refresca cada `ms`. */
export const useNow = (ms: number): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
};

/** Empieza en `true`: nada se anima hasta saber que la persona lo permite. */
export const useReduceMotion = (): boolean => {
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (v) => alive && setReduce(v),
      () => undefined,
    );
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
};

export interface Action {
  busy: boolean;
  error: ErrorId | null;
  run: (fn: () => Promise<void>) => void;
}
/** Una acción a la vez; el fallo queda como ID del catálogo. */
export const useAction = (): Action => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorId | null>(null);
  return {
    busy,
    error,
    run: (fn) => {
      if (busy) return;
      setBusy(true);
      setError(null);
      fn()
        .catch((e: unknown) => setError(errorIdOf(e)))
        .finally(() => setBusy(false));
    },
  };
};
