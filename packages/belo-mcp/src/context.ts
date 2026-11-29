import type { BeloToolName } from '@plata-clara/core';

/** Quién llama. Lo construye el servidor a partir de la sesión, nunca del cuerpo de la petición. */
export type UserCtx = { kind: 'user'; userRef: string };
export type CaseAgentCtx = { kind: 'case_agent'; userRef: string };
export type AnalystCtx = { kind: 'analyst'; analystId: string };
export type CallerCtx = UserCtx | CaseAgentCtx | AnalystCtx;

const USER_TOOLS = [
  'belo_get_balances',
  'belo_list_transactions',
  'belo_get_transaction',
  'belo_preview_transfer',
  'belo_get_hold_status',
  'belo_submit_case_docs',
  'belo_get_case_timeline',
] as const satisfies readonly BeloToolName[];

/** Lista blanca por agente (F6 §6). Solo la consola humana ve `belo_case_decision`. */
export const ALLOWLIST: Record<CallerCtx['kind'], ReadonlySet<BeloToolName>> = {
  user: new Set(USER_TOOLS),
  case_agent: new Set(['belo_get_transaction', 'belo_get_case_timeline']),
  analyst: new Set([...USER_TOOLS, 'belo_case_decision']),
};
