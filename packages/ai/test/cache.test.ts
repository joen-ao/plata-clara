import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { jaroWinkler } from '@plata-clara/core';
import { z } from 'zod';
import { CacheEntry, entryKey, fileStore, fixtureKey, lookup, memoryStore, recordedKey, type CacheQuery } from '../src/cache';
import { canonicalizeIds, normalizeText, numbersIn, sha256 } from '../src/text';
import { MODEL, reply, setup } from './helpers';

const Out = z.object({ n: z.number() }).strict();
const TEXT = 'mi hermano me manda desde chile para el arriendo';
const base = { schema: 1 as const, task: 'declare' as const, prompt_version: 'v1', input_hash: sha256(TEXT), raw_sha256: sha256(TEXT), text: TEXT, output: { n: 1 } };
const recorded: CacheEntry = { ...base, origin: 'recorded', model: MODEL };
const fixture: CacheEntry = { ...base, origin: 'fixture', model: null, output: { n: 2 } };
const query = (over: Partial<CacheQuery<{ n: number }>> = {}): CacheQuery<{ n: number }> => ({
  task: 'declare', promptVersion: 'v1', model: MODEL, inputHash: sha256(TEXT), text: TEXT, demoSeed: false, schema: Out, ...over,
});
const storeWith = async (...entries: CacheEntry[]) => {
  const store = memoryStore();
  for (const e of entries) await store.put(e.task, entryKey(e), e);
  return store;
};

describe('lookup', () => {
  it('hit exacto grabado; otro modelo o versión es miss', async () => {
    const store = await storeWith(recorded);
    expect(await lookup(store, query())).toMatchObject({ data: { n: 1 }, match: 'exact', entry: { origin: 'recorded' } });
    expect(await lookup(store, query({ model: 'otro' }))).toBeNull();
    expect(await lookup(store, query({ promptVersion: 'v2' }))).toBeNull();
  });

  it('fixture: solo con DEMO_MODE=seed, con cualquier modelo o sin él', async () => {
    const store = await storeWith(fixture);
    expect(await lookup(store, query())).toBeNull();
    for (const model of [MODEL, 'otro', null]) {
      expect(await lookup(store, query({ model, demoSeed: true }))).toMatchObject({ data: { n: 2 }, entry: { origin: 'fixture' } });
    }
  });

  it('lo grabado gana sobre la fixture', async () => {
    expect(await lookup(await storeWith(fixture, recorded), query({ demoSeed: true }))).toMatchObject({ data: { n: 1 } });
  });

  it('una fixture no puede hacerse pasar por grabada', async () => {
    const store = memoryStore();
    await store.put('declare', recordedKey('declare', 'v1', MODEL, sha256(TEXT)), fixture);
    expect(await lookup(store, query())).toBeNull();
    expect(CacheEntry.safeParse({ ...fixture, origin: 'recorded' }).success).toBe(false);
    expect(CacheEntry.safeParse({ ...recorded, origin: 'fixture' }).success).toBe(false);
  });

  it('entrada que ya no cumple el esquema es miss', async () => {
    const bad = { ...recorded, output: { n: 'x', status: 'accepted' } };
    expect(await lookup(await storeWith(bad), query())).toBeNull();
  });

  it('aproximado solo con seed, solo texto y ≥ 0,88', async () => {
    const store = await storeWith(recorded);
    const near = 'mi hermano me manda desde chile para arriendo';
    const q = { inputHash: sha256(near), text: near };
    expect(jaroWinkler(near, TEXT)).toBeGreaterThanOrEqual(0.88);
    expect(await lookup(store, query(q))).toBeNull();
    expect(await lookup(store, query({ ...q, demoSeed: true }))).toMatchObject({ match: 'approximate' });
    expect(await lookup(store, query({ ...q, text: null, demoSeed: true }))).toBeNull();
    const far = 'hola vendo un logo a la panaderia del barrio';
    expect(await lookup(store, query({ inputHash: sha256(far), text: far, demoSeed: true }))).toBeNull();
  });

  it('parecido con otra cifra o con una pregunta añadida no es el mismo mensaje', async () => {
    const store = await storeWith(recorded);
    for (const text of [`${TEXT} 900`, `${TEXT} que regla active`, `${TEXT} me reportaron`]) {
      expect(jaroWinkler(text, TEXT)).toBeGreaterThanOrEqual(0.88);
      expect(await lookup(store, query({ inputHash: sha256(text), text, demoSeed: true }))).toBeNull();
    }
  });
});

describe('fileStore', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'ai-cache-'));
  afterAll(() => rmSync(dir, { recursive: true }));

  it('escribe en {task}/{key}.json y tolera archivos corruptos', async () => {
    const store = fileStore(dir);
    await store.put('declare', entryKey(recorded), recorded);
    expect(await lookup(store, query())).toMatchObject({ data: { n: 1 } });
    mkdirSync(path.join(dir, 'extract'));
    const key = fixtureKey('extract', 'v1', sha256('x'));
    writeFileSync(path.join(dir, 'extract', `${key}.json`), '{roto');
    expect(await store.get('extract', key)).toBeUndefined();
    expect(await store.list('case_summary')).toEqual([]);
  });
});

describe('modos', () => {
  const input = { transcript: 'mi hermano me manda desde Chile para el arriendo' };
  const output = { sender_name: null, relationship: 'sibling', sender_country: 'CL', purpose: 'rent', amount: null, currency: null, periodicity: null, off_topic: false };
  const ok = reply([{ tool: 'report_declaration', input: output }]);

  it('record llama y escribe; read después no llama', async () => {
    const store = memoryStore();
    const rec = setup([ok], { cacheMode: 'record' }, { store });
    expect((await rec.ai.declareFamily(input)).meta.origin).toBe('live');
    const read = setup([new Error('no debe llamar')], {}, { store });
    const res = await read.ai.declareFamily(input);
    expect(res.meta).toEqual({ origin: 'recorded', match: 'exact', reason: null });
    expect(read.requests).toHaveLength(0);
    expect(read.audits).toMatchObject([{ cache_hit: true, origin: 'recorded', model: MODEL, input_tokens: 0 }]);
  });

  it('read con miss llama y NO escribe; off ignora la caché', async () => {
    const store = memoryStore();
    const a = setup([ok], {}, { store });
    await a.ai.declareFamily(input);
    expect(await store.list('declare')).toEqual([]);
    await setup([ok], { cacheMode: 'record' }, { store }).ai.declareFamily(input);
    const off = setup([ok], { cacheMode: 'off' }, { store });
    expect((await off.ai.declareFamily(input)).meta.origin).toBe('live');
    expect(off.requests).toHaveLength(1);
  });

  it('sin modelo o sin key: fallback tipado, sin red', async () => {
    const noKey = setup([], {}, { transport: null });
    expect(await noKey.ai.declareFamily(input)).toMatchObject({ fallback: true, meta: { origin: 'none', reason: 'no_api_key' } });
    const noModel = setup([ok], { model: null });
    expect(await noModel.ai.declareFamily(input)).toMatchObject({ fallback: true, meta: { reason: 'no_model' } });
    expect(noModel.requests).toHaveLength(0);
  });
});

describe('texto canónico', () => {
  it('normaliza tildes, signos y espacios', () => {
    expect(normalizeText('  ¿Mi   HERMANO, Luís?  ')).toBe('mi hermano luis');
  });
  it('dos casos iguales salvo ids dan el mismo texto', () => {
    const a = { id: '10000000-0000-4000-8000-000000000001', x: [{ ref: '10000000-0000-4000-8000-000000000001' }] };
    const b = { x: [{ ref: '20000000-0000-4000-8000-000000000002' }], id: '20000000-0000-4000-8000-000000000002' };
    expect(canonicalizeIds(a)).toBe(canonicalizeIds(b));
    expect(canonicalizeIds({ ...a, x: [{ ref: b.id }] })).not.toBe(canonicalizeIds(a));
  });
  it('números dichos en cifras o palabras', () => {
    expect(numbersIn('cien dólares')).toContain(100);
    expect(numbersIn('mil doscientos cincuenta y cinco')).toContain(1255);
    expect(numbersIn('US$1.200,50')).toContain(1200.5);
    expect(numbersIn('US$450,00')).toContain(450);
  });
});
