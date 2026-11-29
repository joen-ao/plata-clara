import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const files = ['app', 'components', 'lib'].flatMap((d) =>
  readdirSync(join(ROOT, d), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(ts|tsx)$/.test(e.name))
    .map((e) => join(e.parentPath, e.name)),
);
const all = [...files, join(ROOT, 'proxy.ts'), join(ROOT, 'next.config.ts')].map((f) => ({ path: relative(ROOT, f), text: readFileSync(f, 'utf8') }));
const having = (re: RegExp) => all.filter((f) => re.test(f.text)).map((f) => f.path).sort();

const MODULE = 'lib/server/compliance-db.ts';

describe('segregación en el código de la consola', () => {
  it('encuentra archivos (guarda del propio test)', () => expect(all.length).toBeGreaterThan(30));
  it('solo la ruta de demo de ROS importa la conexión a compliance', () => {
    expect(having(/(?:from|import\(|import)\s*['"][^'"]*compliance/)).toEqual(['app/api/console/demo/ros/route.ts']);
  });
  it('COMPLIANCE_DATABASE_URL y el esquema solo aparecen en ese módulo', () => {
    expect(having(/COMPLIANCE_DATABASE_URL/)).toEqual([MODULE]);
    expect(having(/(?:from|update|into|join)\s+compliance\./i)).toEqual([MODULE]);
  });
  it('ningún módulo escribe holds, movements ni accounts', () => {
    expect(having(/(?:update|insert into|delete from)\s+(?:public\.)?(?:holds|movements|accounts|cases|case_events)\b/i)).toEqual([]);
    expect(having(/\.from\([^)]*\)\s*\.(?:insert|update|upsert|delete)\(/)).toEqual([]);
  });
  it('decide_case no se llama directo: solo por BeloPort', () => {
    expect(having(/decide_case\(|decide_case\b.*`/)).toEqual([]);
    expect(having(/\.caseDecision\(/)).toEqual(['app/api/console/cases/[id]/decision/route.ts']);
  });
  it('todo lo de lib/server con base de datos es server-only', () => {
    for (const f of all.filter((x) => x.path.startsWith('lib/server/') && /postgres|process\.env|serverEnv/.test(x.text) && x.path !== 'lib/server/cookies.ts')) {
      expect(f.text, f.path).toMatch(/^import 'server-only';/);
    }
  });
  it('nada se expone al navegador ni usa service role', () => {
    expect(having(/NEXT_PUBLIC_|SERVICE_ROLE|getSession\(/).filter((p) => p !== 'next.config.ts')).toEqual([]);
    for (const f of all.filter((x) => /^'use client'/.test(x.text))) expect(f.text, f.path).not.toMatch(/lib\/server|process\.env/);
  });
  it('cada route handler valida sesión por su cuenta', () => {
    for (const f of all.filter((x) => x.path.startsWith('app/api/console/') && x.path.endsWith('route.ts'))) {
      const handlers = f.text.match(/export const (GET|POST)/g)?.length ?? 0;
      expect(f.text.match(/await requireAnalyst\(\)/g)?.length, f.path).toBe(handlers);
    }
    for (const f of all.filter((x) => x.path.startsWith('app/api/demo/') && x.path.endsWith('route.ts'))) expect(f.text, f.path).toContain('demoCaller(');
  });
});
