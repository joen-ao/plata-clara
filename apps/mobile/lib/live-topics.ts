import type { Topic } from './resource';

/** Qué se vuelve a pedir a la API cuando cambia cada tabla; nada sale del contenido del evento. */
export const LIVE_TOPICS = {
  holds: ['holds', 'money', 'movements'],
  notifications: ['notices', 'movements', 'holds', 'money'],
  movements: ['movements', 'money'],
} as const satisfies Record<string, readonly Topic[]>;
