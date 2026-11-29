import postgres from 'postgres';
import { DEMO_IDS, ensureAuthUsers, ensureDemoFiles, resetDemo } from '../../scripts/lib/demo';
import { loadEnv, ScriptEnv } from '../../scripts/lib/env';

export { DEMO_IDS };
export const env = loadEnv(ScriptEnv);
const open = (key: string) => postgres(process.env[key] ?? '', { max: 2, prepare: false, onnotice: () => undefined });
export const admin = open('DATABASE_URL');
export const roles = {
  pc_belo_mock: open('BELO_MOCK_DATABASE_URL'),
  pc_console: open('CONSOLE_DATABASE_URL'),
  pc_compliance: open('COMPLIANCE_DATABASE_URL'),
  pc_user_agent: open('USER_AGENT_DATABASE_URL'),
};
export const closeAll = () => Promise.all([admin, ...Object.values(roles)].map((s) => s.end()));

export async function reset() {
  await Promise.all([ensureAuthUsers(env), ensureDemoFiles(env)]);
  await resetDemo(env.DATABASE_URL);
}

/** Corre como PostgREST: rol `authenticated` con los claims del JWT. */
export function asJwt<T>(sub: string, fn: (tx: postgres.TransactionSql) => Promise<T>, role?: string): Promise<T> {
  const claims = JSON.stringify({ sub, role: 'authenticated', app_metadata: role ? { role } : {} });
  return admin.begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${claims}, true)`;
    await tx.unsafe('set local role authenticated');
    return fn(tx);
  }) as Promise<T>;
}
