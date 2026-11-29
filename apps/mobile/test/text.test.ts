import { describe, expect, it } from 'vitest';
import { fitSize, glue, glueParts, splitLast, textWidth } from '../lib/text';

const plain = (s: string) => s.replace(/\u00A0/g, '_');

describe('números y unidades en el mismo renglón', () => {
  it.each([
    ['Tiempo transcurrido: 3 h 12 min', 'Tiempo transcurrido: 3_h_12_min'],
    ['Tu plata está libre · 3 h 12 min', 'Tu plata está libre_· 3_h_12_min'],
    ['Tiempo estimado: 1 día 4 h', 'Tiempo estimado: 1_día_4_h'],
    ['menos de 1 min', 'menos de 1_min'],
    ['Vale por 55 s', 'Vale por 55_s'],
    ['Bs. 24.625,00', 'Bs._24.625,00'],
    ['Luis · Chile · US$100,00', 'Luis · Chile · US$100,00'],
    ['son 2 horas y 3 sobres', 'son 2 horas y 3 sobres'],
  ])('%s', (text, expected) => expect(plain(glue(text))).toBe(expected));
});

it('en trozos no cambia ni una letra del catálogo', () => {
  const text = 'Tu plata está libre · 3 h 12 min';
  expect(glueParts(text)).toEqual([{ part: 'Tu plata está ', keep: false }, { part: 'libre ·', keep: true }, { part: ' ', keep: false }, { part: '3 h 12 min', keep: true }]);
  expect(glueParts('Va Bs. 24.625,00 y 5 s.').map((p) => p.part).join('')).toBe('Va Bs. 24.625,00 y 5 s.');
  expect(glueParts('Inicio')).toEqual([{ part: 'Inicio', keep: false }]);
});

describe('montos que siempre caben', () => {
  it('parte la última palabra sin perder texto', () => {
    expect(splitLast('Tu plata va en camino')).toEqual(['Tu plata va en ', 'camino']);
    expect(splitLast('Enviado')).toEqual(['', 'Enviado']);
  });
  it.each(['US$62,30', 'US$98.765.432,10', 'COP$123.456.789,50'])('%s en 236 puntos', (text) => {
    const size = fitSize(text, 44, 236);
    expect(textWidth(text, size)).toBeLessThanOrEqual(236);
    expect(size).toBeGreaterThanOrEqual(12);
    expect(fitSize(text, 44, 236, 2)).toBeLessThanOrEqual(size);
  });
});
