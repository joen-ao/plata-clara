import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const API = ['documents', 'income-sources', 'trusted-contacts', 'movements', 'holds', 'notices', 'money', 'savings', 'remittances', 'fx'];
const read = (dirs: string[]) =>
  dirs.flatMap((d) =>
    readdirSync(join(ROOT, d), { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && /\.tsx?$/.test(e.name))
      .map((e) => join(e.parentPath, e.name))
      .map((f) => ({ path: relative(ROOT, f), text: readFileSync(f, 'utf8') })),
  );
const routes = read(API.map((d) => `app/api/${d}`));
const lib = read(['lib/mobile']);
const all = [...routes, ...lib];
const having = (re: RegExp, files = all) => files.filter((f) => re.test(f.text)).map((f) => f.path).sort();

describe('aislamiento de la API móvil', () => {
  it('encuentra archivos (guarda del propio test)', () => {
    expect(routes.length).toBeGreaterThanOrEqual(19);
    expect(lib.length).toBeGreaterThanOrEqual(12);
  });
  it('nadie importa ni consulta el esquema segregado', () => {
    expect(having(/compliance/i)).toEqual([]);
    expect(having(/risk_flags|ros_status|risk_score/i)).toEqual([]);
  });
  it('lo que entra a la IA sale de un módulo puro, sin base de datos', () => {
    const f = lib.find((x) => x.path.endsWith('case-input.ts'));
    expect(f?.text).not.toMatch(/consoleSql|supabase|server\/|\.from\(|process\.env/);
  });
  it('la IA solo se crea con auditoría', () => {
    expect(having(/createAi\(/)).toEqual(['lib/mobile/audit.ts']);
    expect(having(/anthropic/i)).toEqual([]);
  });
  it('ninguna ruta puede liberar un caso ni decidirlo', () => {
    expect(having(/['"`]released['"`]/)).toEqual([]);
    expect(having(/status\s*=\s*['"]?released/i)).toEqual([]);
    expect(having(/decide_case|caseDecision|issue_approval_code|approval_code/)).toEqual([]);
  });
  it('sin service role ni escrituras directas sobre plata, retenciones o casos', () => {
    expect(having(/SERVICE_ROLE|createServerClient|NEXT_PUBLIC_/)).toEqual([]);
    expect(having(/(?:update|delete from)\s+public\.|insert into\s+public\.(?!audit_log|fx_cache)/i)).toEqual([]);
    expect(having(/(?<!createHash\('sha256'\))\.(?:update|upsert|delete)\(/)).toEqual([]);
    expect(having(/\.insert\(/)).toEqual(['lib/mobile/db.ts', 'lib/mobile/incoming-movement.ts']);
  });
  it('plata: solo con el JWT de la usuaria', () => {
    expect(having(/consoleSql/, lib.filter((f) => f.path.endsWith('money.ts')))).toEqual([]);
    expect(having(/apply_savings|apply_remittance/)).toEqual(['lib/mobile/db.ts', 'lib/mobile/money.ts']);
  });
  it('toda ruta pasa por el handler y responde preflight', () => {
    for (const f of routes) {
      const exported = [...f.text.matchAll(/export const (GET|POST|PUT|PATCH|DELETE) = (\w+)/g)].map((m) => m[2]);
      expect(exported.length, f.path).toBeGreaterThan(0);
      for (const e of exported) expect(['mobileRoute', 'mobileRouteWith'], f.path).toContain(e);
      expect(f.text, f.path).toContain('export const OPTIONS = preflight;');
      expect(f.text, f.path).not.toMatch(/Response\.json|NextResponse|req\.json/);
    }
  });
  it('user_ref sale de la sesión: ninguna ruta lo lee del cuerpo', () => {
    expect(having(/body\.(?:user_id|user_ref)|params\.user/)).toEqual([]);
  });
});
