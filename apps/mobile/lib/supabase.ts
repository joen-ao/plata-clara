import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { env } from './env';
import { deviceStorage } from './storage';

/** Solo sesión y Realtime: los datos se piden siempre a la API. */
export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    // En web (solo verificación visual) supabase-js usa localStorage por defecto.
    ...(Platform.OS === 'web' ? {} : { storage: deviceStorage }),
    storageKey: 'plataclara.session',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}
