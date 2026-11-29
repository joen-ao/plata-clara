/** Evals de banderas: 10 estafas sintéticas contra el modelo. El veredicto es determinístico y se prueba en packages/notify. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { createAi, loadAiConfig } from '../packages/ai/src/index';

const ROOT = import.meta.dirname;
const data = z.array(z.object({ text: z.string(), flags: z.array(z.string()) })).parse(JSON.parse(readFileSync(path.join(ROOT, 'sms/scams.json'), 'utf8')));
const config = { ...loadAiConfig(), demoSeed: false, cacheMode: 'off' as const };
if (!config.apiKey || !config.model) { console.error('Necesita ANTHROPIC_API_KEY y ANTHROPIC_MODEL. No se publicó nada.'); process.exit(2); }
const ms: number[] = [];
const ai = createAi({ config, audit: (r) => { ms.push(r.latency_ms); } });
let hit = 0, total = 0, extra = 0, fallbacks = 0;
const rows: string[] = [];
for (const { text, flags } of data) {
  const { explanation, meta } = await ai.explainScam({ text });
  if (explanation.fallback) fallbacks++;
  const got: string[] = explanation.flags.map((f) => f.flag_id);
  const missed = flags.filter((f) => !got.includes(f));
  const added = got.filter((f) => !flags.includes(f));
  hit += flags.length - missed.length; total += flags.length; extra += added.length;
  rows.push(`| ${text.slice(0, 60).replaceAll('|', ' ')}… | ${meta.origin} | ${missed.join(', ') || '—'} | ${added.join(', ') || '—'} |`);
}
const recall = (100 * hit) / total;
const report = [`# Evals de banderas · ${new Date().toISOString().slice(0, 10)}`, '',
  `Modelo \`${config.model}\` · 10 mensajes sintéticos en vivo. Muestra chica.`, '',
  `Recall: ${hit}/${total} (${recall.toFixed(1)} %, meta ≥ 85 %). Banderas no esperadas: ${extra}. Sin respuesta de IA: ${fallbacks}. Latencia: mediana ${ms.sort((a, b) => a - b)[Math.floor(ms.length / 2)]} ms, máxima ${ms.at(-1)} ms.`, '',
  '| Mensaje | Origen | Faltó | Sobró |', '|---|---|---|---|', ...rows, ''].join('\n');
mkdirSync(path.join(ROOT, 'results'), { recursive: true });
writeFileSync(path.join(ROOT, `results/sms-${new Date().toISOString().slice(0, 10)}.md`), report);
console.log(report);
process.exit(recall >= 85 ? 0 : 1);
