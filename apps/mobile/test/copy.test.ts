/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const walk = (dir: string): string[] =>
  readdirSync(`${root}/${dir}`, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));

const LETTERS = /\p{L}/u;
/** Atributos y opciones que la persona ve u oye. */
const VISIBLE = new Set(['accessibilityLabel', 'accessibilityHint', 'accessibilityValue', 'aria-label', 'alt', 'placeholder', 'title', 'label', 'subtitle', 'hint', 'text', 'body', 'flag', 'tabBarLabel', 'dialogTitle', 'headerTitle']);

const literalsOf = (node: ts.Node): string[] => {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.flatMap((s) => [s.literal.text])];
  if (ts.isJsxExpression(node) && node.expression) return literalsOf(node.expression);
  if (ts.isParenthesizedExpression(node)) return literalsOf(node.expression);
  if (ts.isConditionalExpression(node)) return [...literalsOf(node.whenTrue), ...literalsOf(node.whenFalse)];
  if (ts.isBinaryExpression(node)) return [...literalsOf(node.left), ...literalsOf(node.right)];
  return [];
};

/** Copia escrita a mano en un archivo. */
export const findHardcoded = (name: string, source: string): string[] => {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: string[] = [];
  const report = (text: string) => {
    if (LETTERS.test(text)) out.push(text.trim());
  };
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) return;
    if (ts.isJsxText(node)) report(node.text);
    if (ts.isJsxExpression(node) && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) literalsOf(node).forEach(report);
    if (ts.isJsxAttribute(node) && VISIBLE.has(node.name.getText(file)) && node.initializer) literalsOf(node.initializer).forEach(report);
    if (ts.isPropertyAssignment(node) && VISIBLE.has(node.name.getText(file))) {
      // Estilos y tablas de IDs usan objetos o IDs del catálogo.
      literalsOf(node.initializer).filter((x) => !/^(UI|MSG|DOC|FLAG|TIP|CARD|HOLD_CAT)_[A-Z0-9_]+$/.test(x)).forEach(report);
    }
    // Red de seguridad: una frase (o una palabra con tilde) en cualquier literal.
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && /[áéíóúñ¿¡]|\p{L}+ \p{L}+ \p{L}+/iu.test(node.text)) report(node.text);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return [...new Set(out)];
};

describe('sin copia escrita a mano', () => {
  const files = [...walk('app'), ...walk('components')];
  it('hay archivos que revisar', () => expect(files.length).toBeGreaterThan(30));
  it.each(files)('%s', (f) => expect(findHardcoded(f, readFileSync(`${root}/${f}`, 'utf8'))).toEqual([]));

  it.each([
    '<Text>Hola</Text>', "<Text>{'Hola'}</Text>", '<Text>{a ? `Hola ${b}` : c}</Text>', '<View accessibilityLabel="Cerrar" />', "<View accessibilityLabel={x ? 'Cerrar' : y} />",
    '<Field placeholder="Tu nombre" />', "<S options={{ title: 'Inicio' }} />", "const x = <T>{f('Pagó')}</T>",
  ])('detecta %s', (src) => expect(findHardcoded('x.tsx', src)).not.toEqual([]));
  it.each(["<Text>{t('UI_BACK')}</Text>", '<Text>{notice.code}</Text>', '<Icon name="check" />', "<S options={{ title: t('UI_TAB_HOME') }} />"])('acepta %s', (src) => expect(findHardcoded('x.tsx', src)).toEqual([]));
});

describe('reglas de pantalla', () => {
  const read = (f: string) => readFileSync(`${root}/${f}`, 'utf8');

  it('la tarjeta familiar no acepta montos ni retenciones', () => {
    const file = ts.createSourceFile('f.tsx', read('components/FamilyCard.tsx'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const props = file.statements.find((s): s is ts.InterfaceDeclaration => ts.isInterfaceDeclaration(s) && s.name.text === 'FamilyCardProps');
    expect(props?.members.map((m) => m.name?.getText(file))).toEqual(['status', 'senderFirstName', 'date']);
    expect(read('components/FamilyCard.tsx')).not.toMatch(/amount|money\(|hold|Hold|useResource|api\./);
  });
  it('el veredicto no conoce banderas y las banderas no conocen el veredicto', () => {
    expect(read('components/Verdict.tsx')).not.toMatch(/explain|flag/i);
    expect(read('components/Flags.tsx')).not.toMatch(/verdict(?!o)/i);
  });
  it('la notificación local es solo el texto genérico', () => {
    const src = read('lib/feedback.ts');
    expect(src.match(/scheduleNotificationAsync\(/g)).toHaveLength(1);
    expect(src).toMatch(/body: renderMessage\('MSG_PUSH_GENERIC', \{\}, \{ channel: 'push' \}\)/);
    expect(src).not.toMatch(/title:|subtitle:|data:/);
    const others = [...walk('app'), ...walk('components'), ...walk('lib')].filter((f) => f !== 'lib/feedback.ts');
    expect(others.filter((f) => /scheduleNotificationAsync|expo-notifications/.test(read(f)))).toEqual([]);
  });
  it('toda pantalla de F5 dice "Simulado"', () => {
    for (const f of [...walk('app/enviar'), 'app/(tabs)/mi-plata/index.tsx']) expect(read(f), f).toMatch(/<SimulatedBadge \/>/);
  });
  it('sin claves ni contraseñas en la app', () => {
    const all = [...walk('app'), ...walk('components'), ...walk('lib')].map(read).join('\n');
    expect(all).not.toMatch(/x-demo-key|DEMO_KEY|SERVICE_ROLE|password: ['"]/);
  });
  it('las fotos no se recomprimen', () => {
    expect(read('lib/documents.ts')).toMatch(/quality: 1,\s+allowsEditing: false/);
  });
});
