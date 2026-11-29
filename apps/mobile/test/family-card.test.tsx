import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('react-native-web'));
const { FamilyCard } = await import('../components/FamilyCard');

const DATE = '2026-12-01';
const SHOWN = '1 dic 2026';
const render = (status: 'on_the_way' | 'sent', senderFirstName: string | null): { text: string; html: string } => {
  const html = renderToStaticMarkup(createElement(FamilyCard, { status, senderFirstName, date: DATE }));
  return { html, text: html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() };
};

describe('tarjeta familiar: lo que de verdad se dibuja', () => {
  it.each([
    ['on_the_way', `Tu plata va en camino Yorgelis · ${SHOWN}`],
    ['sent', `Enviado Yorgelis · ${SHOWN}`],
  ] as const)('%s', (status, expected) => expect(render(status, 'Yorgelis').text).toBe(expected));

  const cases = (['on_the_way', 'sent'] as const).flatMap((status) => ['Yorgelis', null, 'US$450', 'Ana450'].map((name) => [status, name] as const));
  it.each(cases)('%s con %s: sin montos ni retención', (status, name) => {
    const { text, html } = render(status, name);
    expect(text).toContain(SHOWN);
    const rest = text.replace(SHOWN, '');
    expect(rest).not.toMatch(/\d|[$€]|USD|COP|Bs\./);
    expect(text.normalize('NFD').replace(/\p{M}/gu, '')).not.toMatch(/revision|retencion|reteni|verificacion/i);
    expect(html).not.toMatch(/href|https?:|aria-label/);
  });
});
