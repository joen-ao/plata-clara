import 'server-only';
import postgres from 'postgres';
import { z } from 'zod';
import { BeloErrorCode, IncomeSourceStatus, parsePlatformEnv, TrustedContactStatus, Uuid, type CaseDecision } from '@plata-clara/core';
import { DemoStatusRes } from '../schemas';
import { serverEnv } from './env';
import { beloHttp } from './http';

// Rol `pc_console`: no lee tablas, solo ejecuta estas funciones. Sin acceso a `compliance`.
const store = globalThis as { __pcConsole?: postgres.Sql };
export const consoleSql = () =>
  (store.__pcConsole ??= postgres(serverEnv().CONSOLE_DATABASE_URL, { max: 3, prepare: false, onnotice: () => undefined }));

const FnError = z.object({ ok: z.literal(false), error: BeloErrorCode });
function unwrap<S extends z.ZodType<{ ok: true }>>(schema: S, value: unknown): z.output<S> {
  const r = z.union([schema, FnError]).parse(value);
  if (!r.ok) throw beloHttp((r as z.infer<typeof FnError>).error);
  return r as z.output<S>;
}

export async function openCase(caseId: string, analystId: string) {
  const [r] = await consoleSql()`select public.open_case(${caseId}, ${analystId}) as res`;
  return unwrap(z.object({ ok: z.literal(true), opened: z.boolean() }), r?.['res']);
}

export async function issueApprovalCode(caseId: string, analystId: string, action: CaseDecision, code: string) {
  const [r] = await consoleSql()`select public.issue_approval_code(${caseId}, ${analystId}, ${action}, ${code}) as res`;
  unwrap(z.object({ ok: z.literal(true) }), r?.['res']);
}

export async function reviewIncomeSource(sourceId: string, analystId: string, decision: 'accepted' | 'needs_info') {
  const [r] = await consoleSql()`select public.review_income_source(${sourceId}, ${analystId}, ${decision}) as res`;
  return unwrap(z.object({ ok: z.literal(true), status: IncomeSourceStatus }), r?.['res']);
}

export async function reviewTrustedContact(contactId: string, analystId: string) {
  const [r] = await consoleSql()`select public.review_trusted_contact(${contactId}, ${analystId}) as res`;
  return unwrap(z.object({ ok: z.literal(true), status: TrustedContactStatus }), r?.['res']);
}

export async function resetDemo(triggeredBy: string): Promise<string> {
  await consoleSql()`select demo.reset()`;
  const [r] = await consoleSql()`select public.log_demo_event('reset', ${triggeredBy}) as id`;
  return Uuid.parse(r?.['id']);
}

export async function aiStats(): Promise<DemoStatusRes> {
  const [r] = await consoleSql()`select public.demo_ai_stats() as res`;
  return DemoStatusRes.parse({ ...(r?.['res'] as object), adapter: parsePlatformEnv(process.env).BELO_ADAPTER });
}

export async function logNotice(caseId: string, messageId: string, sent: boolean): Promise<void> {
  if (sent) await consoleSql()`select public.log_notice_sent(${caseId}, ${messageId})`;
  else await consoleSql()`select public.log_notice_failed(${caseId}, ${messageId})`;
}
