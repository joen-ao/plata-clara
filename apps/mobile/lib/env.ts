import { z } from 'zod';
import { isDemoMode } from './demo-gate';

/** Solo valores públicos: aquí nunca entra un secreto. */
export const env = z
  .object({
    apiUrl: z.url(),
    supabaseUrl: z.url(),
    supabaseAnonKey: z.string().min(1),
    /** Solo muestra el panel oculto: la autorización la da la sesión de la usuaria en el servidor. */
    demoMode: z.string().optional(),
  })
  .parse({
    apiUrl: process.env.EXPO_PUBLIC_API_URL,
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    demoMode: process.env.EXPO_PUBLIC_DEMO_MODE,
  });

export const isDemo = isDemoMode(env.demoMode);
