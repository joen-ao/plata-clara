import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** Los recorridos parten siempre del estado inicial del guion. La config ya exige Supabase local. */
export default function setup() {
  execFileSync('pnpm', ['demo:reset'], { cwd: fileURLToPath(new URL('../../..', import.meta.url)), stdio: 'ignore' });
}
