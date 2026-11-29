import { defineConfig } from 'vitest/config';

// Estos tests borran y siembran datos: solo contra Supabase local.
const url = process.env['DATABASE_URL'] ?? '';
if (!['127.0.0.1', 'localhost'].includes(url ? new URL(url).hostname : '')) {
  throw new Error('tests/db solo corre contra Supabase local (DATABASE_URL en 127.0.0.1)');
}
export default defineConfig({ test: { include: ['tests/db/**/*.test.ts'], fileParallelism: false, testTimeout: 15_000 } });
