import { summarizeCase, type CaseInput, type CaseSummaryResult } from './case-summary';
import { declareFamily, type DeclareResult } from './declare';
import { extractDocument, type ExtractInput, type ExtractResult } from './extract';
import { createAiContext, type AiDeps } from './run';
import { explainScam, type ExplainResult } from './scam-flags';

/** Las cuatro tareas de IA. Ninguna decide, cambia estados ni mueve plata. Ante cualquier fallo devuelven su fallback tipado. */
export interface Ai {
  extractDocument(input: ExtractInput): Promise<ExtractResult>;
  declareFamily(input: { transcript: string }): Promise<DeclareResult>;
  summarizeCase(input: CaseInput): Promise<CaseSummaryResult>;
  explainScam(input: { text: string }): Promise<ExplainResult>;
}

export function createAi(deps: AiDeps): Ai {
  const ctx = createAiContext(deps);
  return {
    extractDocument: (input) => extractDocument(ctx, input),
    declareFamily: (input) => declareFamily(ctx, input),
    summarizeCase: (input) => summarizeCase(ctx, input),
    explainScam: (input) => explainScam(ctx, input),
  };
}

export { loadAiConfig, type AiConfig } from './config';
export { AiAuditRecord, AiFailure, AiOrigin, AiTask, type AiMeta, type AuditSink } from './types';
export type { AiDeps } from './run';
export type { ModelResponse, Transport } from './client';
export { CacheEntry, fileStore, memoryStore, type CacheStore } from './cache';
export { ExtractionField, MAX_DOCUMENT_BYTES, type DocumentMime, type ExtractInput, type ExtractResult } from './extract';
export { Transcript, type DeclareResult } from './declare';
export { AiCaseSummary, CaseInput, type CaseSummaryResult } from './case-summary';
export {
  FlagId,
  ScamExplanation,
  Span,
  TipId,
  deterministicFlags,
  type ExplainResult,
  type ScamFlag,
} from './scam-flags';
export { detectInjection, detectProbe } from './guards';
