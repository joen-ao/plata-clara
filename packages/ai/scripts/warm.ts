/** Graba respuestas reales (`recorded`) de los insumos del guion y de los evals. Necesita API key y modelo. */
import { CASES } from '../fixtures/demo';
import { createAi, loadAiConfig, type AiMeta } from '../src/index';
import { documents, manifest, readLines } from './inputs';

const config = { ...loadAiConfig(), cacheMode: 'record' as const };
if (!config.apiKey || !config.model) {
  console.error(
    'ai:warm graba respuestas reales y necesita ANTHROPIC_API_KEY y ANTHROPIC_MODEL. No se llamó a ningún modelo ni se escribió nada.',
  );
  process.exit(1);
}

let failed = 0;
const usage = { input: 0, output: 0 };
const ai = createAi({
  config,
  audit: (r) => {
    usage.input += r.input_tokens;
    usage.output += r.output_tokens;
  },
});
const report = (label: string, meta: AiMeta) => {
  if (meta.origin !== 'live') failed++;
  console.log(`${meta.origin === 'live' ? 'ok   ' : 'FALLA'} ${label}${meta.reason ? ` (${meta.reason})` : ''}`);
};

for (const doc of documents()) report(doc.path, (await ai.extractDocument(doc)).meta);
for (const file of manifest()) {
  for (const line of file.kind === 'voice' ? readLines(file.path) : []) {
    report(`${file.path}: ${line}`, (await ai.declareFamily({ transcript: line })).meta);
  }
  for (const line of file.kind === 'sms' ? readLines(file.path) : []) {
    report(file.path, (await ai.explainScam({ text: line })).meta);
  }
}
for (const [i, { input }] of CASES.entries()) report(`caso ${i + 1}`, (await ai.summarizeCase(input)).meta);

console.log(`Modelo ${config.model}. Tokens: ${usage.input} entrada, ${usage.output} salida. Fallas: ${failed}`);
process.exit(failed === 0 ? 0 : 1);
