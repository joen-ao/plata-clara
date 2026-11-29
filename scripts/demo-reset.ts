import { ensureAuthUsers, ensureDemoFiles, resetDemo } from './lib/demo';
import { loadEnv, ScriptEnv } from './lib/env';

const env = loadEnv(ScriptEnv);
// Un entorno no se resetea con el comando del otro.
const isLocal = [env.SUPABASE_URL, env.DATABASE_URL].every((u) => ['127.0.0.1', 'localhost'].includes(new URL(u).hostname));
if (isLocal === process.argv.includes('--cloud')) {
  throw new Error(isLocal ? '.env.cloud.local apunta a local' : '.env.local apunta a la nube: usa pnpm cloud:demo:reset');
}
const start = performance.now();
console.log(`Reiniciando demo en ${new URL(env.SUPABASE_URL).host} (adapter ${env.BELO_ADAPTER})`);
await Promise.all([ensureAuthUsers(env), ensureDemoFiles(env)]);
await resetDemo(env.DATABASE_URL);
console.log(`Listo en ${((performance.now() - start) / 1000).toFixed(2)} s`);
