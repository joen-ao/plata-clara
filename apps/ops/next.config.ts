import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

// Las variables viven en la raíz del monorepo. No pisa lo que ya venga del entorno y nada
// de esto se expone al navegador: no hay NEXT_PUBLIC_* ni `env` en esta config.
const envFile = fileURLToPath(new URL('../../.env.local', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const supabaseOrigin = process.env['SUPABASE_URL'] ? new URL(process.env['SUPABASE_URL']).origin : '';
const isDev = process.env.NODE_ENV === 'development';

const csp = [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data: ${supabaseOrigin}`,
  `frame-src ${supabaseOrigin || "'none'"}`,
  `connect-src 'self'${isDev ? ' ws:' : ''}`,
  `frame-ancestors 'none'`,
  `form-action 'self'`,
  `base-uri 'none'`,
].join('; ');

const config: NextConfig = {
  transpilePackages: ['@plata-clara/ai', '@plata-clara/belo-mcp', '@plata-clara/core', '@plata-clara/notify'],
  turbopack: { root: fileURLToPath(new URL('../..', import.meta.url)) },
  // Sin empaquetar: si no, Turbopack copia el código fuente del driver a los estáticos públicos.
  serverExternalPackages: ['postgres'],
  // La caché de demo se lee con fs: el trazado de Vercel no la ve sola.
  outputFileTracingIncludes: { '/api/**': ['../../packages/ai/cache/**/*.json'] },
  poweredByHeader: false,
  devIndicators: false,
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
      ],
    },
  ],
};
export default config;
