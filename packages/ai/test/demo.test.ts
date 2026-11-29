import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { build, FOOTER, loadTemplates } from '../../../synthetic/generate';
import { CASES, EXTRACTIONS } from '../fixtures/demo';
import { buildFixtures } from '../scripts/fixtures';
import { documents, manifest, readBytes, readLines, SYNTHETIC } from '../scripts/inputs';
import { CacheEntry, entryKey, fileStore, resolveCacheDir } from '../src/cache';
import { sha256 } from '../src/text';
import { setup } from './helpers';

/** Como en la tarima: seed, sin key ni modelo, caché del repo. */
const demo = (model: string | null = null) =>
  setup([], { demoSeed: true, model }, { transport: null, store: fileStore(resolveCacheDir(null)) });

describe('guion sin red', () => {
  it('documentos de demo salen de la caché como fixture, con cualquier modelo', async () => {
    for (const { files, output } of EXTRACTIONS) {
      for (const file of files) {
        const doc = documents().find((d) => d.path === file);
        if (!doc) throw new Error(file);
        for (const model of [null, 'cualquiera']) {
          const { ai, audits } = demo(model);
          const res = await ai.extractDocument(doc);
          expect(res).toMatchObject({ status: 'done', meta: { origin: 'fixture', match: 'exact' }, extraction: { amount: output.amount } });
          expect(audits).toMatchObject([{ origin: 'fixture', cache_hit: true, model: null }]);
        }
      }
    }
  });

  it('dictado: tres variantes y la frase del guion', async () => {
    for (const transcript of readLines('voice/hermano-luis.txt')) {
      expect((await demo().ai.declareFamily({ transcript })).meta).toMatchObject({ origin: 'fixture', match: 'exact' });
    }
    const res = await demo().ai.declareFamily({ transcript: 'Mi hermano me manda para el arriendo.' });
    expect(res).toMatchObject({
      meta: { origin: 'fixture', match: 'approximate' },
      declaration: { relationship: 'sibling', purpose: 'rent', sender_country: null, amount: null },
    });
  });

  it('los cuatro SMS y los dos casos', async () => {
    for (const f of manifest().filter((x) => x.kind === 'sms')) {
      const [text = ''] = readLines(f.path);
      const res = await demo().ai.explainScam({ text });
      expect(res).toMatchObject({ meta: { origin: 'fixture' }, explanation: { fallback: false } });
      for (const s of res.explanation.flags.flatMap((x) => x.spans)) expect(s.end).toBeLessThanOrEqual(text.length);
    }
    for (const { input, output } of CASES) {
      expect(await demo().ai.summarizeCase(input)).toMatchObject({ summary: output, meta: { origin: 'fixture' } });
    }
  });

  it('la factura que ve el caso es la que devuelve la extracción', async () => {
    const res = await demo().ai.extractDocument({ bytes: readBytes('invoices/factura-nov-ok.pdf'), mime: 'application/pdf', kind: 'invoice' });
    expect(res.extraction).toEqual(CASES[0]?.input.documents[0]?.extraction);
  });

  it('fuera de DEMO_MODE=seed ninguna fixture responde', async () => {
    const { ai } = setup([], {}, { transport: null, store: fileStore(resolveCacheDir(null)) });
    const res = await ai.declareFamily({ transcript: readLines('voice/hermano-luis.txt')[0] ?? '' });
    expect(res.meta).toEqual({ origin: 'none', match: null, reason: 'no_api_key' });
  });
});

describe('repo al día', () => {
  it('la caché guardada es exactamente la que genera el script, y está marcada', () => {
    const dir = resolveCacheDir(null);
    const stored = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json'));
    for (const e of buildFixtures()) {
      const file = path.join(dir, e.task, `${entryKey(e)}.json`);
      expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(e);
    }
    for (const f of stored) {
      const e = CacheEntry.parse(JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
      expect(path.basename(f)).toBe(`${entryKey(e)}.json`);
    }
  });

  it('los PDF tienen siempre los mismos bytes y el manifest coincide', async () => {
    const a = await build();
    const b = await build();
    for (const [file, bytes] of a.files) {
      expect(sha256(bytes)).toBe(sha256(b.files.get(file) ?? new Uint8Array()));
      expect(sha256(readBytes(file))).toBe(sha256(bytes));
    }
    expect(readFileSync(path.join(SYNTHETIC, 'manifest.json'), 'utf8')).toBe(a.manifest);
    expect(loadTemplates()).toHaveLength(15);
  });

  it('todo es ficticio: pie en la plantilla y solo dominios .test', () => {
    expect(FOOTER).toBe('DOCUMENTO FICTICIO – Plata Clara demo');
    const text = [
      ...manifest().filter((f) => f.mime === 'text/plain').flatMap((f) => readLines(f.path)),
      ...loadTemplates().flatMap((t) => t.lines),
    ].join('\n');
    for (const [url] of text.matchAll(/https?:\/\/[^\s/]+/g)) expect(url).toMatch(/\.test$/);
  });
});
