import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCatalogSource, GENERATED_PATH, YAML_PATH } from '../scripts/codegen-catalog';
import { catalog } from '../src';
import { findForbiddenWords, lintMessage, type LintableMessage } from '../src/catalog/lint';

const entries: [string, LintableMessage][] = Object.entries(catalog.messages);

describe('catálogo: reglas F6 §4', () => {
  it.each(entries)('%s cumple', (id, m) => expect(lintMessage(id, m)).toEqual([]));

  it('la aprobación se declara simulada', () => expect(catalog.approved_by).toContain('simulado'));

  it('solo FLAG_WHATSAPP nombra WhatsApp y ningún canal lo admite', () => {
    expect(entries.filter(([, m]) => /whatsapp/i.test(m.text)).map(([id]) => id)).toEqual(['FLAG_WHATSAPP']);
    expect(entries.some(([, m]) => m.channels.includes('whatsapp'))).toBe(false);
  });

  it('el push es único y sin campos', () => {
    const push = entries.filter(([, m]) => m.channels.includes('push'));
    expect(push.map(([id]) => id)).toEqual(['MSG_PUSH_GENERIC']);
    expect(push[0]?.[1].fields).toEqual({});
  });
});

describe('el lint detecta', () => {
  const base: LintableMessage = { text: 'Hola.', fields: {}, channels: ['in_app'], audience: 'user' };
  const lint = (m: Partial<LintableMessage>, id = 'MSG_X') => lintMessage(id, { ...base, ...m });

  it.each([
    'riesgo', 'riesgosa', 'Sospechoso', 'alerta', 'ROS', 'reporte', 'UIAF', 'umbral', 'límite', 'limite',
    'score', 'puntaje', 'lista', 'sanción', 'lavado',
  ])('palabra prohibida: %s', (w) => expect(lint({ text: `Esto es ${w}.` })).toHaveLength(1));

  it.each(['Listo', 'otros', 'rostro', 'enlaces', 'Alcancía', 'bolívares'])('no marca: %s', (w) =>
    expect(findForbiddenWords(w)).toEqual([]),
  );

  it.each(['ve a https://x.test', 'www.belo', 'entra a belo.app/x'])('URL: %s', (text) =>
    expect(lint({ text })).toContain('URL'),
  );
  it('arroba', () => expect(lint({ text: 'a@b' })).toContain('AT_SIGN'));
  it.each(['+57 300 123 4567', '3001234567', '(601) 123-4567'])('teléfono: %s', (text) =>
    expect(lint({ text })).toContain('PHONE'),
  );
  it('WhatsApp', () => expect(lint({ text: 'Por WhatsApp' })).toContain('WHATSAPP'));
  it.each(['push', 'sms', 'family_card'])('monto en %s', (c) =>
    expect(lint({ channels: [c], fields: { a: 'money' } })).toContain(`MONEY_IN:${c}`),
  );
  it('SMS sin pie', () => expect(lint({ channels: ['sms'] })).toContain('SMS_FOOTER'));
  it('tarjeta que menciona la revisión', () =>
    expect(lint({ channels: ['family_card'], text: 'En revisión' })).toContain('CARD_MENTIONS_HOLD'));
});

describe('codegen', () => {
  const yaml = readFileSync(YAML_PATH, 'utf8');
  it('generated.ts está al día con messages.yaml', () =>
    expect(readFileSync(GENERATED_PATH, 'utf8')).toBe(buildCatalogSource(yaml)));
  it('no existe el tipo texto libre', () =>
    expect(() => buildCatalogSource(yaml.replace('amount: money', 'amount: text'))).toThrow());
  it('un campo del texto sin declarar no compila', () =>
    expect(() => buildCatalogSource(yaml.replace('Recibido', 'Recibido {motivo}'))).toThrow());
  it('no se puede quitar el aviso de aprobación simulada', () =>
    expect(() => buildCatalogSource(yaml.replace(' (simulado para la hackathon)', ''))).toThrow());
});
