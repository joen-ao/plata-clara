import type Anthropic from '@anthropic-ai/sdk';
import type { z } from 'zod';
import { entryKey, fileStore, lookup, resolveCacheDir, type CacheEntry, type CacheStore } from './cache';
import { anthropicTransport, callModel, type ModelCall, type Transport } from './client';
import { loadAiConfig, type AiConfig } from './config';
import { AiAuditRecord, type AiFailure, type AiMeta, type AiOrigin, type AiTask, type AuditSink } from './types';

export interface AiContext {
  config: AiConfig;
  /** `null` si no hay API key: nunca se intenta salir a la red. */
  transport: Transport | null;
  store: CacheStore;
  audit: AuditSink;
}

export interface AiDeps {
  config?: AiConfig;
  transport?: Transport | null;
  store?: CacheStore;
  /** Obligatorio: toda llamada a IA queda registrada (SPEC §8.3). */
  audit: AuditSink;
}

export function createAiContext(deps: AiDeps): AiContext {
  const config = deps.config ?? loadAiConfig();
  return {
    config,
    transport: deps.transport !== undefined ? deps.transport : config.apiKey ? anthropicTransport(config.apiKey) : null,
    store: deps.store ?? fileStore(resolveCacheDir(config.cacheDir)),
    audit: deps.audit,
  };
}

export interface TaskDef<T> extends Pick<ModelCall<T>, 'system' | 'effort' | 'maxTokens' | 'timeoutMs'> {
  task: AiTask;
  promptVersion: string;
  toolName: string;
  toolDescription: string;
  schema: z.ZodType<T>;
}

export interface TaskInput {
  content: Anthropic.ContentBlockParam[];
  inputHash: string;
  rawSha256: string;
  text: string | null;
}

export type TaskOutcome<T> =
  | { data: T; meta: AiMeta; rawMatch: boolean }
  | { data: null; meta: AiMeta; rawMatch: false };

export async function runTask<T>(ctx: AiContext, def: TaskDef<T>, input: TaskInput): Promise<TaskOutcome<T>> {
  const started = performance.now();
  const { config, transport, store } = ctx;
  const { model } = config;

  const finish = async (
    data: T | null,
    meta: { origin: AiOrigin; match: AiMeta['match']; reason: AiFailure | null },
    used: { model: string | null; input_tokens: number; output_tokens: number; cache_hit: boolean },
    rawMatch: boolean,
  ): Promise<TaskOutcome<T>> => {
    try {
      await ctx.audit(
        AiAuditRecord.parse({
          task: def.task,
          prompt_version: def.promptVersion,
          latency_ms: Math.round(performance.now() - started),
          origin: meta.origin,
          outcome: meta.reason ?? 'ok',
          ...used,
        }),
      );
    } catch {
      // Sin registro no hay respuesta de IA.
      return { data: null, meta: { origin: 'none', match: null, reason: 'audit_failed' }, rawMatch: false };
    }
    return data === null ? { data: null, meta, rawMatch: false } : { data, meta, rawMatch };
  };
  const noUsage = { input_tokens: 0, output_tokens: 0 };

  if (config.cacheMode === 'read') {
    const hit = await lookup(store, {
      task: def.task,
      promptVersion: def.promptVersion,
      model,
      inputHash: input.inputHash,
      text: input.text,
      demoSeed: config.demoSeed,
      schema: def.schema,
    });
    if (hit) {
      return finish(
        hit.data,
        { origin: hit.entry.origin, match: hit.match, reason: null },
        { model: hit.entry.model, ...noUsage, cache_hit: true },
        hit.entry.raw_sha256 === input.rawSha256,
      );
    }
  }

  if (!model || !transport) {
    const reason = model ? 'no_api_key' : 'no_model';
    return finish(null, { origin: 'none', match: null, reason }, { model, ...noUsage, cache_hit: false }, false);
  }

  const out = await callModel(transport, {
    model,
    system: def.system,
    tool: { name: def.toolName, description: def.toolDescription, schema: def.schema },
    content: input.content,
    effort: def.effort,
    maxTokens: def.maxTokens,
    // Al grabar no hay nadie esperando: el límite en vivo no aplica.
    timeoutMs: config.cacheMode === 'record' ? Math.max(def.timeoutMs, 60_000) : def.timeoutMs,
  });
  const used = { model, input_tokens: out.input_tokens, output_tokens: out.output_tokens, cache_hit: false };
  if (!out.ok) return finish(null, { origin: 'none', match: null, reason: out.reason }, used, false);

  if (config.cacheMode === 'record') {
    const entry: CacheEntry = {
      schema: 1,
      origin: 'recorded',
      task: def.task,
      prompt_version: def.promptVersion,
      model,
      input_hash: input.inputHash,
      raw_sha256: input.rawSha256,
      text: input.text,
      output: out.data,
    };
    await store.put(def.task, entryKey(entry), entry);
  }
  return finish(out.data, { origin: 'live', match: null, reason: null }, used, true);
}
