import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { buildCaseInput, checkDocument } from '../../apps/ops/lib/mobile/case-input';
import { CacheEntry, createAi, fileStore } from '../../packages/ai/src/index';
import { resolveCacheDir } from '../../packages/ai/src/cache';

const FILE = 'invoices/factura-nov-ok.pdf';
const DOCUMENT_ID = '18000000-0000-4000-8000-000000000002';
const GEMELA = '10000000-0000-4000-8000-000000000002';
const SYNTHETIC = new URL('../../synthetic/', import.meta.url);

const Manifest = z.object({ files: z.array(z.object({ path: z.string(), sha256: z.string() })) });

/** Los bytes del archivo sintético, comprobados contra synthetic/manifest.json. */
export async function twinFile() {
  const manifest = Manifest.parse(JSON.parse(await readFile(new URL('manifest.json', SYNTHETIC), 'utf8')));
  const entry = manifest.files.find((f) => f.path === FILE);
  const bytes = new Uint8Array(await readFile(new URL(FILE, SYNTHETIC)));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (entry?.sha256 !== sha256) throw new Error(`${FILE} no coincide con synthetic/manifest.json`);
  // Misma ruta que usa la app: {usuaria}/{sha256}.pdf.
  return { bytes, sha256, mime: 'application/pdf' as const, kind: 'invoice' as const, storage_path: `${GEMELA}/${sha256}.pdf` };
}

/**
 * Lo que la app habría guardado para la gemela, con el mismo código: lectura y resumen GRABADOS (nunca fixtures ni red)
 * y coincidencias calculadas. El modelo es el de la grabación, no el del entorno.
 */
export async function twinEvidence() {
  const { bytes, ...file } = await twinFile();
  const store = fileStore(resolveCacheDir(null));
  const recorded = (await store.list('extract')).flatMap((raw) => {
    const e = CacheEntry.safeParse(raw);
    return e.success && e.data.origin === 'recorded' && e.data.input_hash === file.sha256 ? [e.data.model] : [];
  });
  const preferred = process.env['ANTHROPIC_MODEL'];
  const model = recorded.find((m) => m === preferred) ?? recorded[0];
  if (!model) throw new Error(`No hay lectura grabada de ${FILE}: corre pnpm ai:warm`);

  const used = new Map<string, { model: string | null; prompt_version: string; origin: string }>();
  const ai = createAi({
    store,
    transport: null,
    config: { model, apiKey: null, cacheMode: 'read', cacheDir: null, demoSeed: false },
    audit: (r) => void used.set(r.task, r),
  });
  const read = await ai.extractDocument({ bytes, mime: file.mime, kind: file.kind });
  const meta = used.get('extract');
  if (read.status !== 'done' || read.meta.origin !== 'recorded' || !meta) throw new Error(`La lectura grabada de ${FILE} no sirve`);

  const movement = {
    id: '13000000-0000-4000-8000-000000000002', amount: 450, currency: 'USD' as const, counterparty_name: 'Brightline Studio LLC',
    counterparty_country: 'US', rail: 'ach' as const, occurred_at: new Date(Date.now() - 190 * 60_000).toISOString(),
  };
  const doc = { id: DOCUMENT_ID, kind: file.kind, extraction: read.extraction };
  const { result, matches, discrepancies: found } = checkDocument(doc, movement, []);
  const discrepancies = found.map((d) => ({ ...d, user_acknowledged: false }));
  const { summary } = await ai.summarizeCase(buildCaseInput({ movement, source: null, docs: [doc], matches, discrepancies, userNote: null }));
  const from = used.get('case_summary');
  return {
    document: { id: DOCUMENT_ID, ...file, extraction: read.extraction, origin: read.meta.origin, model: meta.model, prompt_version: meta.prompt_version },
    result,
    matches,
    discrepancies,
    // Sin grabación exacta no se inventa: la consola dice "Resumen no disponible".
    summary: summary && from ? { output: summary, origin: from.origin, model: from.model, prompt_version: from.prompt_version } : null,
  };
}
