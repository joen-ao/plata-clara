import { createApi } from './api-client';
import { env } from './env';
import { supabase } from './supabase';

export { ApiError, errorIdOf, type ErrorId } from './api-client';

export const api = createApi({
  baseUrl: env.apiUrl,
  supabaseUrl: env.supabaseUrl,
  getToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
  fetch: (url, init) => fetch(url, init),
});
