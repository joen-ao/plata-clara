import 'server-only';
import { after } from 'next/server';

/** Trabajo posterior a la respuesta. Fuera de una petición de Next (tests) corre igual, sin bloquear. */
export function background(name: string, fn: () => Promise<void>): void {
  const safe = () =>
    fn().catch((e: unknown) => {
      console.error(`[mobile] ${name}:`, e instanceof Error ? e.name : 'desconocido');
    });
  try {
    after(safe);
  } catch {
    void safe();
  }
}
