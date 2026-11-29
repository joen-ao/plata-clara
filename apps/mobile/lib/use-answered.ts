import { useEffect, useSyncExternalStore } from 'react';
import { createAnswered } from './answered';
import { deviceStorage } from './storage';

export const answered = createAnswered(deviceStorage);

/** Null mientras carga: así no reaparece por un instante lo que ya se respondió. */
export const useAnswered = (userId: string | null): readonly string[] | null => {
  useEffect(() => {
    if (userId !== null) void answered.load(userId);
  }, [userId]);
  return useSyncExternalStore(answered.subscribe, () => (userId === null ? null : answered.get(userId)));
};
