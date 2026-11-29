import 'server-only';
import { connectBeloMock, createBeloPort, PostgresBeloBackend, type BeloPort } from '@plata-clara/belo-mcp';
import { serverEnv } from './env';

// Único camino que cambia el estado de la plata. `belo_case_decision` exige analista y código.
const store = globalThis as { __pcBelo?: BeloPort };
export const beloPort = (): BeloPort =>
  (store.__pcBelo ??= createBeloPort(process.env, () => new PostgresBeloBackend(connectBeloMock(serverEnv().BELO_MOCK_DATABASE_URL))));
