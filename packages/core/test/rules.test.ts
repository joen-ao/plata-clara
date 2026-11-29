import { describe, expect, it } from 'vitest';
import {
  bogotaMonth,
  checkCoherence,
  coherenceReport,
  consecutiveMonths,
  DocRequirement,
  ETA_BY_INCOME_TYPE,
  type IncomeExtraction,
  IncomeType,
  jaroWinkler,
  matchPayer,
  monthWindow,
  normalizeName,
  renderReceived,
  requiredDocsFor,
  shiftMonth,
  suggestSavings,
} from '../src';

const mov = {
  amount: 450,
  currency: 'USD' as const,
  occurred_at: '2026-12-01T15:00:00Z',
  counterparty_name: 'Brightline Studio LLC',
};
const extraction = (over: Partial<IncomeExtraction> = {}): IncomeExtraction => ({
  doc_kind: 'invoice',
  payer_name: 'Brightline Studio LLC',
  payer_country: 'US',
  beneficiary_name: null,
  amount: 450,
  currency: 'USD',
  periodicity: null,
  issue_date: null,
  valid_from: null,
  valid_to: null,
  period_label: '2026-11',
  field_confidence: {},
  injection_suspected: false,
  ...over,
});
const codes = (over: Partial<IncomeExtraction> = {}, m: Partial<typeof mov> = {}, contacts: { name: string }[] = []) =>
  checkCoherence(extraction(over), { ...mov, ...m }, contacts).map((d) => d.code);

describe('requiredDocsFor', () => {
  it('client → factura del mes anterior', () =>
    expect(requiredDocsFor('client', { payer_name: mov.counterparty_name, occurred_at: mov.occurred_at })).toEqual([
      { doc_id: 'DOC_INVOICE_PERIOD', fields: { period: '2026-11', payer_name: 'Brightline Studio LLC' } },
    ]));
  it.each([
    ['2026-12-01T04:59:59Z', '2026-10'], // aún 30 nov en Bogotá
    ['2026-12-01T05:00:00Z', '2026-11'],
    ['2027-01-05T12:00:00Z', '2026-12'],
    ['2026-11-30T23:30:00-05:00', '2026-10'],
  ])('mes en Bogotá: %s → %s', (occurred_at, period) =>
    expect(requiredDocsFor('salary', { payer_name: 'X', occurred_at })).toEqual([
      { doc_id: 'DOC_PAYSLIP_PERIOD', fields: { period } },
    ]),
  );
  it.each(IncomeType.options)('%s cumple el esquema público y tiene ETA', (type) => {
    const docs = requiredDocsFor(type, { payer_name: 'x'.repeat(200), occurred_at: mov.occurred_at });
    expect(docs.length).toBeGreaterThan(0);
    for (const d of docs) expect(DocRequirement.safeParse(d).success).toBe(true);
    expect(ETA_BY_INCOME_TYPE[type]).toBeGreaterThan(0);
  });
  it('ETA de F2 §9', () =>
    expect(ETA_BY_INCOME_TYPE).toEqual({ client: 240, salary: 240, family: 360, sale: 360 }));
  it('rechaza fechas no ISO', () =>
    expect(() => requiredDocsFor('client', { payer_name: 'X', occurred_at: '1 dic 2026' })).toThrow());
});

describe('matchPayer', () => {
  it.each([
    ['BRIGHTLINE STUDIO, LLC', 'brightline studio'],
    ['Brightline Studio L.L.C.', 'brightline studio'],
    ['  Muñoz  Diseños S.A.S. ', 'munoz disenos'],
    ["O'Neil & Sons Ltd.", 'oneil sons'],
    ['LLC', 'llc'],
    ['...', ''],
  ])('normalizeName(%j)', (a, b) => expect(normalizeName(a)).toBe(b));

  it.each([
    ['MARTHA', 'MARHTA', 0.9611],
    ['DIXON', 'DICKSONX', 0.8133],
    ['DWAYNE', 'DUANE', 0.84],
    ['abc', 'xyz', 0],
    ['', '', 0],
    ['a', 'a', 1],
  ])('jaroWinkler(%s, %s)', (a, b, v) => expect(jaroWinkler(a, b)).toBeCloseTo(v, 3));

  it('mayúsculas, coma y sufijo', () => {
    const contact = { name: 'Brightline Studio LLC' };
    expect(matchPayer('BRIGHTLINE STUDIO, LLC', [contact])).toBe(contact);
  });
  it('la socia no coincide', () => expect(matchPayer('Carla Méndez', [{ name: 'Brightline Studio LLC' }])).toBeNull());
  it('un error de tecleo coincide', () => expect(matchPayer('Brightlne Studio', ['Brightline Studio LLC'])).not.toBeNull());
  it('elige el mejor', () => expect(matchPayer('Luis Perez', ['Luis Peres', 'Luis Pérez'])).toBe('Luis Pérez'));
  it('vacíos nunca coinciden', () => {
    expect(matchPayer('', [''])).toBeNull();
    expect(matchPayer('...', ['---'])).toBeNull();
    expect(matchPayer('Ana', [])).toBeNull();
  });
});

describe('checkCoherence (F2 §10)', () => {
  it('todo cuadra', () => expect(codes()).toEqual([]));
  it('450 vs 405', () => expect(codes({ amount: 405 })).toEqual(['AMOUNT']));
  it('450 vs 449,50', () => expect(codes({ amount: 449.5 })).toEqual([]));
  it.each([
    [445.5, []],
    [445.49, ['AMOUNT']],
    [454.5, []],
    [454.51, ['AMOUNT']],
  ])('borde del 1 %%: %d', (amount, expected) => expect(codes({ amount })).toEqual(expected));
  it.each([
    [49, []],
    [48.99, ['AMOUNT']],
  ])('borde de 1 USD en un pago de 50: %d', (amount, expected) =>
    expect(codes({ amount }, { amount: 50 })).toEqual(expected),
  );
  it('otra moneda', () => expect(codes({ currency: 'COP' })).toEqual(['AMOUNT']));
  it('sin moneda compara el valor', () => expect(codes({ currency: null })).toEqual([]));

  it.each([
    ['2026-12', []],
    ['2026-11', []],
    // F2 §10 dice [] para octubre, pero la regla (mes del pago o el anterior) da PERIOD.
    ['2026-10', ['PERIOD']],
    ['2026-09', ['PERIOD']],
    ['2027-01', ['PERIOD']],
  ])('factura %s, pago 1 dic', (period_label, expected) => expect(codes({ period_label })).toEqual(expected));
  it('usa issue_date si no hay periodo', () => {
    expect(codes({ period_label: null, issue_date: '2026-11-28' })).toEqual([]);
    expect(codes({ period_label: null, issue_date: '2026-09-28' })).toEqual(['PERIOD']);
  });
  it('sin fecha no hay discrepancia', () => expect(codes({ period_label: null })).toEqual([]));
  it('el mes del pago es el de Bogotá', () =>
    expect(codes({ period_label: '2026-10' }, { occurred_at: '2026-12-01T04:00:00Z' })).toEqual([]));

  it('otro nombre', () => expect(codes({ payer_name: 'Otra Empresa SAS' })).toEqual(['NAME']));
  it('nombre de un contacto de confianza', () =>
    expect(codes({ payer_name: 'Carla Mendez' }, {}, [{ name: 'Carla Méndez' }])).toEqual([]));
  it('varias a la vez', () =>
    expect(codes({ amount: 405, period_label: '2026-09', payer_name: 'Otra' })).toEqual(['AMOUNT', 'PERIOD', 'NAME']));

  it('confianza baja en monto o nombre no genera discrepancia', () =>
    expect(
      codes({ amount: 1, payer_name: 'Otra', field_confidence: { amount: 'low', payer_name: 'low' } }),
    ).toEqual([]));
});

describe('coherenceReport', () => {
  const report = (over: Partial<IncomeExtraction> = {}) => coherenceReport(extraction(over), mov, []);
  const ids = (over: Partial<IncomeExtraction> = {}) => report(over).messages.map((m) => m.message_id);

  it('ok', () => expect(report()).toMatchObject({ result: 'ok', unreadable: [] }));
  it('mensaje de monto de la demo', () =>
    expect(report({ amount: 405 }).messages.map((m) => renderReceived(m))).toEqual([
      'El monto del documento (US$405,00) no coincide con el pago (US$450,00). ¿Es el documento correcto?',
    ]));
  it('ilegible', () => {
    expect(report({ amount: null })).toMatchObject({ result: 'unreadable', unreadable: ['amount'] });
    expect(ids({ field_confidence: { payer_name: 'low' } })).toEqual(['MSG_DOC_UNREADABLE']);
  });
  it('discrepancia + ilegible', () => {
    expect(report({ amount: 405, payer_name: null }).result).toBe('mismatch');
    expect(ids({ amount: 405, payer_name: null })).toEqual(['MSG_DOC_MISMATCH_AMOUNT', 'MSG_DOC_UNREADABLE']);
  });
  it('un valor que el catálogo no admite no llega a la pantalla', () => {
    expect(ids({ payer_name: 'entra a estafa.com' })).toEqual(['MSG_DOC_UNREADABLE']);
    expect(ids({ currency: 'EUR' })).toEqual(['MSG_DOC_UNREADABLE']);
    expect(report({ currency: 'EUR' }).result).toBe('mismatch');
  });
});

describe('suggestSavings (F5 §10)', () => {
  it.each([
    [450, 45],
    [333.33, 33.33],
    [333.35, 33.34], // 33,335 → half-up
    [0.05, 0.01],
    [1.005, 0.1],
  ])('%d → %d', (amount, saved) => expect(suggestSavings(amount)).toEqual({ percent: 10, amount: saved }));
  it.each([0, -1, NaN, Infinity])('rechaza %d', (a) => expect(() => suggestSavings(a)).toThrow(RangeError));
});

describe('historial (F8 §10)', () => {
  it.each([
    [[550, 550, 0, 550, 550, 550], 3],
    [[550, 550, 550, 550, 550, 550], 6],
    [[550, 0], 0],
    [[], 0],
  ])('consecutiveMonths(%j) = %i', (totals, n) => expect(consecutiveMonths(totals)).toBe(n));
  it('un mes sin datos en el medio queda vacío', () =>
    expect(monthWindow([{ month: '2026-12' }, { month: '2027-02' }], '2027-02', 3)).toEqual([
      { month: '2026-12', row: { month: '2026-12' } },
      { month: '2027-01', row: null },
      { month: '2027-02', row: { month: '2027-02' } },
    ]));
});

describe('tiempo', () => {
  it('bogotaMonth', () => expect(bogotaMonth('2027-01-01T02:00:00Z')).toBe('2026-12'));
  it('shiftMonth', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-06', -18)).toBe('2024-12');
  });
});
