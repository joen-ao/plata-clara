/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { mobile } from '@plata-clara/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ANSWERED_MAX, createAnswered, parseAnswered, withAnswer } from '../lib/answered';
import { createApi, errorIdOf } from '../lib/api-client';
import { acceptsDeclaration, correctionDraft, declarationPlan } from '../lib/declaration';
import { isDemoMode, openIfDemo } from '../lib/demo-gate';
import { explainView, FIXED_TIPS } from '../lib/explain';
import { buildIncomeRequest, initialForm, toComplete } from '../lib/income-form';
import { LIVE_TOPICS } from '../lib/live-topics';
import { payersToAsk } from '../lib/payers';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const read = (f: string) => readFileSync(fileURLToPath(new URL(`../${f}`, import.meta.url)), 'utf8');
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const client = (respond: (url: string, init: RequestInit) => Promise<Response>) => {
  const fetch = vi.fn(respond);
  return { fetch, api: createApi({ baseUrl: 'http://api.test', supabaseUrl: 'http://sb.test', getToken: async () => 'tok', fetch }) };
};

describe('tiempo real', () => {
  it.each(['holds', 'notifications', 'movements'] as const)('%s refresca plata y movimientos', (table) => {
    expect(LIVE_TOPICS[table]).toEqual(expect.arrayContaining(['money', 'movements']));
  });
  it('las tres tablas van filtradas por usuaria y nadie lee el contenido del evento', () => {
    const src = read('lib/live.tsx');
    const handlers = [...src.matchAll(/\.on\('postgres_changes', \{[^}]*table: '(\w+)', filter(?:, select: \['id', 'user_id', 'status'\])? \}, (\([^)]*\)) =>/g)];
    expect(handlers.map((m) => [m[1], m[2]])).toEqual([['holds', '()'], ['notifications', '()'], ['movements', '()']]);
    expect(src).toContain("table: 'movements', filter, select: ['id', 'user_id', 'status'] }");
    expect(src.match(/postgres_changes/g)).toHaveLength(3);
    expect(src).toContain('`user_id=eq.${userId}`');
  });
});

describe('a quién se pregunta si lo conoce', () => {
  const m = (v: Partial<Record<'id' | 'direction' | 'status', string>> & { payer_known?: boolean }) =>
    mobile.MovementPublic.parse({ id: U(1), direction: 'in', amount: { value: 450, currency: 'USD' }, counterparty_name: 'Brightline Studio LLC', status: 'available', occurred_at: '2026-12-01T10:00:00Z', payer_known: false, ...v });
  it('nunca por un pago retenido, aunque no esté en sus contactos', () => {
    expect(payersToAsk([m({ status: 'held' }), m({ status: 'completed' })], [])).toEqual([]);
  });
  it('solo entradas disponibles, sin contacto y sin responder', () => {
    const list = [m({}), m({ id: U(2), direction: 'out' }), m({ id: U(3), payer_known: true }), m({ id: U(4) })];
    expect(payersToAsk(list, [U(4)]).map((x) => x.id)).toEqual([U(1)]);
  });
  it('mientras carga lo respondido no pregunta', () => expect(payersToAsk([m({})], null)).toEqual([]));
});

describe('respuestas guardadas en el celular', () => {
  const memory = () => {
    const map = new Map<string, string>();
    return { map, storage: { getItem: async (k: string) => map.get(k) ?? null, setItem: async (k: string, v: string) => void map.set(k, v) } };
  };
  it('sobreviven a un reinicio y no se mezclan entre usuarias', async () => {
    const { storage } = memory();
    await createAnswered(storage).add(U(90), U(1));
    const restarted = createAnswered(storage);
    expect(restarted.get(U(90))).toBeNull();
    await Promise.all([restarted.load(U(90)), restarted.load(U(91))]);
    expect(restarted.get(U(90))).toEqual([U(1)]);
    expect(restarted.get(U(91))).toEqual([]);
  });
  it('una respuesta dada antes de terminar de cargar se suma a lo guardado y avisa a la pantalla', async () => {
    const { storage } = memory();
    await createAnswered(storage).add(U(90), U(1));
    const store = createAnswered(storage);
    const seen = vi.fn();
    const off = store.subscribe(seen);
    await store.add(U(90), U(2));
    expect(store.get(U(90))).toEqual([U(1), U(2)]);
    expect(seen).toHaveBeenCalled();
    off();
  });
  it('con el celular fallando vale en la sesión', async () => {
    const bad = { getItem: async () => Promise.reject(new Error('x')), setItem: async () => Promise.reject(new Error('x')) };
    const store = createAnswered(bad);
    await store.add(U(90), U(1));
    expect(store.get(U(90))).toEqual([U(1)]);
  });
  it('tope, sin repetidos y sin basura', () => {
    const many = Array.from({ length: ANSWERED_MAX + 5 }, (_, i) => U(i)).reduce<readonly string[]>((l, id) => withAnswer(l, id), []);
    expect(many).toHaveLength(ANSWERED_MAX);
    expect(many.at(-1)).toBe(U(ANSWERED_MAX + 4));
    expect(withAnswer([U(1), U(2)], U(1))).toEqual([U(2), U(1)]);
    expect(parseAnswered(`x,${U(1)},,<script>`)).toEqual([U(1)]);
    expect(parseAnswered(null)).toEqual([]);
  });
});

describe('explicación de banderas', () => {
  const flags = [{ flag_id: 'FLAG_LINK' as const, spans: [{ start: 0, end: 4 }] }];
  it('sin IA muestra las banderas fijas con sus fragmentos y los consejos', () => {
    expect(explainView({ flags, tips: [], fallback: true })).toEqual({ flags, tips: FIXED_TIPS });
    expect(explainView({ flags, tips: FIXED_TIPS, fallback: true })).toEqual({ flags, tips: FIXED_TIPS });
    expect(read('components/Flags.tsx')).not.toMatch(/fallback/);
  });
  it('con IA respeta sus consejos; sin respuesta quedan los fijos', () => {
    expect(explainView({ flags, tips: ['TIP_OPEN_APP'], fallback: false })).toEqual({ flags, tips: ['TIP_OPEN_APP'] });
    expect(explainView({ flags, tips: [], fallback: false }).tips).toEqual(FIXED_TIPS);
    expect(explainView(null)).toEqual({ flags: [], tips: FIXED_TIPS });
  });
  afterEach(() => vi.useRealTimers());
  it('espera más de 8 s y menos de 13 s', async () => {
    vi.useFakeTimers();
    const { api } = client((_u, init) => new Promise((_r, reject) => init.signal?.addEventListener('abort', () => reject(new Error('abort')))));
    let state = 'esperando';
    void api.explain({ explain_token: U(1) }).catch((e: unknown) => (state = errorIdOf(e)));
    await vi.advanceTimersByTimeAsync(9_000);
    expect(state).toBe('esperando');
    await vi.advanceTimersByTimeAsync(4_000);
    expect(state).toBe('MSG_GENERIC_ERROR');
  });
});

describe('retención familiar con declaración', () => {
  const family = { doc_id: 'DOC_FAMILY_DECLARATION' as const, fields: {} };
  const invoice = { doc_id: 'DOC_INVOICE_PERIOD' as const, fields: { period: '2026-11', payer_name: 'Brightline Studio LLC' } };
  const hold = (required_docs: (typeof family | typeof invoice)[], status: 'awaiting_docs' | 'more_info' | 'submitted' = 'awaiting_docs', missing_item: typeof family | typeof invoice | null = null) => ({ required_docs, status, missing_item });
  it('solo cuando es lo único que se pide y aún falta', () => {
    expect(acceptsDeclaration(hold([family]))).toBe(true);
    expect(acceptsDeclaration(hold([invoice], 'more_info', family))).toBe(true);
    expect(acceptsDeclaration(hold([family], 'more_info', invoice))).toBe(false);
    expect(acceptsDeclaration(hold([family, invoice]))).toBe(false);
    expect(acceptsDeclaration(hold([family], 'submitted'))).toBe(false);
    expect(acceptsDeclaration(hold([]))).toBe(false);
  });
  const source = (id: number, type: string, status: string) =>
    mobile.IncomeSourcePublic.parse({ id: U(id), type, payer_name: 'Luis', payer_country: 'CL', amount_expected: { value: 100, currency: 'USD' }, periodicity: 'monthly', status });
  it('usa la registrada, corrige la que le falta un dato o la dicta', () => {
    const ok = source(1, 'family', 'pending_review');
    const fix = source(2, 'family', 'needs_info');
    expect(declarationPlan([source(3, 'client', 'accepted'), fix, ok])).toEqual({ kind: 'use', sources: [ok] });
    expect(declarationPlan([fix])).toEqual({ kind: 'fix', source: fix });
    expect(declarationPlan([source(3, 'client', 'accepted')])).toEqual({ kind: 'new' });
  });
  it('envía sin documentos y con la declaración; sin ninguna de las dos no sale nada', async () => {
    const { api, fetch } = client(async () => json({ status: 'submitted', message_id: 'MSG_CASE_SENT' }));
    await api.holdSubmit(U(1), { document_ids: [], declaration_ref: U(2) });
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1].body))).toEqual({ document_ids: [], declaration_ref: U(2), acknowledged_mismatch: false });
    expect(await api.holdSubmit(U(1), { document_ids: [] }).catch(errorIdOf)).toBe('MSG_GENERIC_ERROR');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('corregir parte de lo conocido y reemplaza la fuente', () => {
    const draft = correctionDraft(source(7, 'family', 'needs_info'));
    const form = initialForm(draft);
    expect(form).toMatchObject({ payer_name: 'Luis', payer_country: 'CL', amount: '100', currency: 'USD', periodicity: 'monthly', relationship: null });
    expect([...toComplete(draft, form)].sort()).toEqual(['purpose', 'relationship']);
    const bare = buildIncomeRequest(draft, form);
    expect(!bare.ok && [...bare.fields].sort()).toEqual(['purpose', 'relationship']);
    const req = buildIncomeRequest(draft, { ...form, relationship: 'sibling', purpose: 'rent' });
    expect(req.ok && req.body).toMatchObject({ replaces_id: U(7), type: 'family', payer_name: 'Luis', relationship: 'sibling' });
    const client = correctionDraft(source(8, 'client', 'needs_info'));
    expect([...toComplete(client, initialForm(client))].sort()).toEqual(['valid_from', 'valid_to']);
    expect(correctionDraft(source(7, 'family', 'needs_info'), U(1)).holdId).toBe(U(1));
  });
  it('una fuente nueva no lleva replaces_id', () => {
    const req = buildIncomeRequest({ type: 'client', messageId: 'MSG_FILE_REVIEW' }, { ...initialForm(correctionDraft(source(1, 'client', 'needs_info'))) });
    expect(req.ok && 'replaces_id' in req.body).toBe(false);
  });
});

describe('panel de demo', () => {
  it.each([undefined, '', 'SEED', 'true', '1', 'seed ', 'prod'])('oculto con %j', (mode) => {
    expect(isDemoMode(mode)).toBe(false);
    expect(openIfDemo(isDemoMode(mode), vi.fn())).toBeUndefined();
  });
  it('el gesto abre el panel solo en modo demo', () => {
    const open = vi.fn();
    openIfDemo(isDemoMode('seed'), open)?.();
    expect(open).toHaveBeenCalledOnce();
  });
  it('la ruta también está cerrada y fuera de demo no consulta nada', () => {
    expect(read('app/_layout.tsx')).toMatch(/<Stack\.Protected guard=\{isDemo\}>\s*<Stack\.Screen name="demo" \/>/);
    expect(read('app/demo.tsx')).toMatch(/export default function Demo\(\) \{\s*return isDemo \? <Panel \/> : <Redirect href="\/" \/>;/);
    expect(read('lib/env.ts')).toContain('isDemo = isDemoMode(env.demoMode)');
  });
  it('el estado viaja con la sesión y no acepta campos de más ni otro adaptador', async () => {
    const status = { ai_calls: 4, cache_hits: 3, cache_misses: 1, adapter: 'mock' };
    const { api, fetch } = client(async () => json(status));
    expect(await api.demoStatus()).toEqual(status);
    expect(fetch.mock.calls[0]?.[0]).toBe('http://api.test/api/demo/status');
    expect(new Headers(fetch.mock.calls[0]?.[1].headers).get('authorization')).toBe('Bearer tok');
    for (const bad of [{ ...status, adapter: 'live' }, { ...status, key: 'x' }])
      expect(await client(async () => json(bad)).api.demoStatus().catch(errorIdOf)).toBe('MSG_GENERIC_ERROR');
  });
});
