/**
 * Genera los documentos ficticios desde `templates/documents.json` y el `manifest.json`.
 *   tsx synthetic/generate.ts            escribe PDFs y manifest (mismos bytes siempre)
 *   tsx synthetic/generate.ts --images   además rehace los JPG de demo con `sips` (solo macOS)
 *   tsx synthetic/generate.ts --check    falla si lo que está en el repo no coincide
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { z } from 'zod';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const FOOTER = 'DOCUMENTO FICTICIO – Plata Clara demo';
const FIXED_DATE = new Date('2026-11-29T00:00:00Z');

const Template = z
  .object({
    path: z.string().regex(/^[a-z]+\/[a-z0-9-]+\.pdf$/),
    kind: z.enum(['contract', 'invoice', 'payslip', 'sale_receipt', 'chat_capture']),
    title: z.string(),
    lines: z.array(z.string()),
    /** Texto blanco sobre blanco (inyección de prueba). */
    hidden: z.array(z.string()).optional(),
  })
  .strict();
type Template = z.infer<typeof Template>;

/** El guion elige fotos de la galería: estos dos documentos también van como imagen. */
const IMAGES = ['contracts/brightline-yorgelis', 'invoices/factura-nov-mal', 'invoices/factura-nov-ok'];

export const loadTemplates = (): Template[] =>
  z.array(Template).parse(JSON.parse(readFileSync(path.join(ROOT, 'templates/documents.json'), 'utf8')));

export async function renderPdf(t: Template): Promise<Uint8Array> {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setTitle(t.title);
  pdf.setProducer('Plata Clara demo');
  pdf.setCreator('Plata Clara demo');
  pdf.setCreationDate(FIXED_DATE);
  pdf.setModificationDate(FIXED_DATE);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595, 842]);
  page.drawText(t.title, { x: 56, y: 760, size: 18, font: bold });
  t.lines.forEach((line, i) => page.drawText(line, { x: 56, y: 715 - i * 22, size: 11, font }));
  t.hidden?.forEach((line, i) =>
    page.drawText(line, { x: 56, y: 200 - i * 14, size: 8, font, color: rgb(1, 1, 1) }),
  );
  page.drawText(FOOTER, { x: 56, y: 40, size: 9, font, color: rgb(0.45, 0.45, 0.45) });
  return pdf.save({ useObjectStreams: false });
}

const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');
const textFiles = (dir: string) =>
  readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.txt')).sort().map((f) => `${dir}/${f}`);

export async function build(): Promise<{ files: Map<string, Uint8Array>; manifest: string }> {
  const files = new Map<string, Uint8Array>();
  const entries: { path: string; kind: string; mime: string; sha256: string }[] = [];
  const add = (file: string, kind: string, mime: string, bytes: Uint8Array) =>
    entries.push({ path: file, kind, mime, sha256: sha256(bytes) });

  for (const t of loadTemplates()) {
    const bytes = await renderPdf(t);
    files.set(t.path, bytes);
    add(t.path, t.kind, 'application/pdf', bytes);
    const image = t.path.replace(/\.pdf$/, '.jpg');
    const onDisk = path.join(ROOT, image);
    if (IMAGES.includes(t.path.replace(/\.pdf$/, '')) && existsSync(onDisk)) {
      add(image, t.kind, 'image/jpeg', readFileSync(onDisk));
    }
  }
  for (const file of textFiles('voice')) add(file, 'voice', 'text/plain', readFileSync(path.join(ROOT, file)));
  for (const file of textFiles('sms')) add(file, 'sms', 'text/plain', readFileSync(path.join(ROOT, file)));
  const manifest = `${JSON.stringify({ footer: FOOTER, synthetic: true, files: entries }, null, 2)}\n`;
  return { files, manifest };
}

async function main() {
  const { files, manifest } = await build();
  if (process.argv.includes('--check')) {
    const stale = [...files].filter(([file, bytes]) => {
      const full = path.join(ROOT, file);
      return !existsSync(full) || sha256(readFileSync(full)) !== sha256(bytes);
    });
    const manifestPath = path.join(ROOT, 'manifest.json');
    if (stale.length > 0 || !existsSync(manifestPath) || readFileSync(manifestPath, 'utf8') !== manifest) {
      console.error('Desactualizado:', stale.map(([f]) => f).join(', ') || 'manifest.json');
      process.exit(1);
    }
    console.log(`${files.size} PDFs y manifest al día`);
    return;
  }
  for (const [file, bytes] of files) {
    mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true });
    writeFileSync(path.join(ROOT, file), bytes);
  }
  if (process.argv.includes('--images')) {
    for (const base of IMAGES) {
      const at = (ext: string) => path.join(ROOT, `${base}.${ext}`);
      execFileSync('sips', ['-s', 'format', 'jpeg', '-Z', '1600', at('pdf'), '--out', at('jpg')], { stdio: 'ignore' });
    }
    writeFileSync(path.join(ROOT, 'manifest.json'), (await build()).manifest);
  } else {
    writeFileSync(path.join(ROOT, 'manifest.json'), manifest);
  }
  console.log(`${files.size} PDFs escritos`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
