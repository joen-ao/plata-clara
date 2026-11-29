import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  CatalogError,
  type CatalogId,
  CatalogIdSchema,
  type FieldsOf,
  HoldStatus,
  HOLD_STATUS_MESSAGE,
  message,
  type Money,
  renderMessage,
  RenderedMessage,
  renderReceived,
} from '../src';

const usd = (value: number): Money => ({ value, currency: 'USD' });
/** Salta los tipos para probar entradas que llegan por la red. */
const raw = renderMessage as unknown as (id: string, fields: object, opts?: object) => string;

describe('renderMessage: formatos', () => {
  it.each([
    [usd(450), 'US$450,00'],
    [usd(1234567.5), 'US$1.234.567,50'],
    [usd(999.995), 'US$1.000,00'],
    [usd(1.005), 'US$1,01'],
    [usd(0), 'US$0,00'],
    [{ value: 350000, currency: 'COP' } as Money, 'COP$350.000,00'],
    [{ value: 12345.67, currency: 'VES' } as Money, 'Bs. 12.345,67'],
  ])('money %j', (amount, text) =>
    expect(renderMessage('MSG_SAVE_DONE', { amount })).toBe(`Listo, apartaste ${text} en tu Alcancía.`),
  );

  it('period', () =>
    expect(renderMessage('DOC_INVOICE_PERIOD', { period: '2026-11', payer_name: 'Brightline Studio LLC' })).toBe(
      'Factura de noviembre de 2026 a Brightline Studio LLC',
    ));

  it.each([
    ['2026-12-03T15:14:00Z', '3 dic 10:14'],
    ['2026-12-01T04:59:00Z', '30 nov 23:59'],
    ['2026-12-01T05:00:00Z', '1 dic 0:00'],
    ['2026-12-03T10:14:00-05:00', '3 dic 10:14'],
  ])('datetime en Bogotá: %s', (sent_at, text) =>
    expect(renderMessage('MSG_VERIFY_GENUINE', { sent_at })).toBe(
      `Sí, este aviso es de Belo. Lo enviamos el ${text}.`,
    ),
  );

  it.each([
    [0, 'menos de 1 min'],
    [5, '5 min'],
    [192, '3 h 12 min'],
    [240, '4 h'],
    [1440, '1 día'],
    [3005, '2 días 2 h 5 min'],
  ])('duration %i', (elapsed, text) =>
    expect(renderMessage('MSG_CASE_RELEASED', { elapsed })).toBe(`Tu plata está libre · ${text}`),
  );

  it('trm y date', () =>
    expect(renderMessage('MSG_TRM_REFERENCE', { trm: 4012.35, trm_date: '2026-12-01' })).toBe(
      'Referencia: TRM 4.012,35 COP por USD del 1 dic 2026 (dato público).',
    ));

  it('relationship_label', () =>
    expect(renderMessage('MSG_HISTORY_LINE_FAMILY', { amount: usd(100), relationship_label: 'sibling' })).toBe(
      'US$100,00 de tu hermano',
    ));

  it('doc_ref arma el nombre del documento con sus campos', () =>
    expect(
      renderMessage('MSG_CASE_MISSING_ITEM', {
        doc_name: { doc_id: 'DOC_PAYSLIP_PERIOD', fields: { period: '2026-11' } },
      }),
    ).toBe('Falta: Desprendible de pago de noviembre de 2026'));

  it('un valor con llaves no se reinterpreta', () =>
    expect(
      renderMessage('MSG_DOC_MISMATCH_NAME', { doc_name: '{payer_name}', payer_name: 'Ana' }),
    ).toContain('a nombre de {payer_name} y'));
});

describe('renderMessage: rechazos', () => {
  const code = (fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      return e instanceof CatalogError ? e.code : 'OTRO';
    }
    return 'OK';
  };

  it('campo no declarado', () =>
    expect(code(() => raw('MSG_OFFLINE', { nota: 'hola' }))).toBe('UNDECLARED_FIELD'));
  it('campo faltante', () => expect(code(() => raw('MSG_SAVE_DONE', {}))).toBe('INVALID_FIELD'));
  it.each(['MSG_NO_EXISTE', 'constructor', '__proto__', 'toString'])('id %s', (id) =>
    expect(code(() => raw(id, {}))).toBe('UNKNOWN_ID'),
  );
  it.each([usd(-1), usd(NaN), usd(Infinity), { value: 1, currency: 'EUR' }, 'US$450', { ...usd(1), extra: 1 }])(
    'money inválido %j',
    (amount) => expect(code(() => raw('MSG_SAVE_DONE', { amount }))).toBe('INVALID_FIELD'),
  );
  it.each([
    '', '   ', 'a'.repeat(81), 'http://x.test', 'www.belo', 'belo-verifica.co', 'Cuenta 12345', 'ana@belo',
    'Ana\nPérez', 'Ana\u202ePérez', 'Ana\u200bPérez',
  ])('person_name inválido %j', (payer_name) =>
    expect(code(() => raw('MSG_PAYER_ADDED', { payer_name }))).toBe('INVALID_FIELD'),
  );
  it.each(['Carla Méndez', 'Brightline Studio LLC', 'Inversiones S.A.S.', 'Studio 2026', "O'Neil & Co."])(
    'person_name válido %s',
    (payer_name) => expect(code(() => raw('MSG_PAYER_ADDED', { payer_name }))).toBe('OK'),
  );
  it.each(['mango-42', 'MANGO42', 'MANGO-421', 'MA-42'])('notice_code %s', (notice_code) =>
    expect(code(() => raw('MSG_NOTICE_CODE_LABEL', { notice_code }))).toBe('INVALID_FIELD'),
  );
  it('doc_ref con nombre malicioso', () =>
    expect(
      code(() => raw('MSG_CASE_MISSING_ITEM', { doc_name: { doc_id: 'DOC_CONTRACT', fields: { payer_name: 'x.com' } } })),
    ).toBe('INVALID_FIELD'));
  it('el error no incluye el valor', () =>
    expect(() => raw('MSG_PAYER_ADDED', { payer_name: 'secreto@x' })).toThrow(/^INVALID_FIELD: MSG_PAYER_ADDED\.payer_name$/));

  it('canales', () => {
    expect(code(() => renderMessage('MSG_CASE_RELEASED', { elapsed: 1 }, { channel: 'push' }))).toBe('CHANNEL_NOT_ALLOWED');
    expect(code(() => renderMessage('MSG_PUSH_GENERIC', {}))).toBe('CHANNEL_NOT_ALLOWED');
    expect(code(() => renderMessage('MSG_PUSH_GENERIC', {}, { channel: 'push' }))).toBe('OK');
    expect(code(() => renderMessage('CARD_SENT', {}, { channel: 'family_card' }))).toBe('OK');
    expect(renderMessage('MSG_SMS_GENERIC', { notice_code: 'MANGO-42' }, { channel: 'sms' })).toBe(
      'Belo: tienes un aviso nuevo en la app. Código MANGO-42. Belo nunca te pedirá datos ni códigos por mensaje.',
    );
  });
});

describe('tipos', () => {
  it('FieldsOf es exacto', () => {
    expectTypeOf<FieldsOf<'MSG_SAVE_DONE'>>().toEqualTypeOf<{ readonly amount: Money }>();
    expectTypeOf<FieldsOf<'MSG_OFFLINE'>>().toEqualTypeOf<Record<string, never>>();
    // @ts-expect-error campo no declarado
    expect(() => renderMessage('MSG_OFFLINE', { nota: 'x' })).toThrow();
    // @ts-expect-error falta el campo
    expect(() => renderMessage('MSG_SAVE_DONE', {})).toThrow();
    // @ts-expect-error id inexistente
    expect(() => renderMessage('MSG_X', {})).toThrow();
  });
});

describe('RenderedMessage', () => {
  it('ida y vuelta', () => {
    const msg = message('MSG_PAYER_UNEXPECTED', { payer_name: 'Carla Méndez' });
    expect(RenderedMessage.parse(JSON.parse(JSON.stringify(msg)))).toEqual(msg);
    expect(renderReceived(msg)).toBe('Te llegó un pago de Carla Méndez. No está en tu expediente. ¿Lo conoces?');
  });
  it.each([
    { message_id: 'MSG_X', fields: {} },
    { message_id: 'MSG_OFFLINE', fields: { nota: 'te reportamos' } },
    { message_id: 'MSG_SAVE_DONE', fields: { amount: 'te reportamos' } },
    { message_id: 'MSG_OFFLINE', fields: {}, text: 'hola' },
  ])('rechaza %j', (v) => expect(RenderedMessage.safeParse(v).success).toBe(false));
  it('admite mensajes de cualquier canal', () =>
    expect(RenderedMessage.safeParse({ message_id: 'MSG_PUSH_GENERIC', fields: {} }).success).toBe(true));
});

describe('estados del SPEC', () => {
  it('todos los estados tienen mensaje y ninguno cambia por escalado', () =>
    expect(Object.keys(HOLD_STATUS_MESSAGE).sort()).toEqual([...HoldStatus.options].sort()));
  it('etiquetas', () => {
    const labels = (['awaiting_docs', 'submitted', 'in_review', 'released', 'rejected'] as const).map((s) =>
      renderMessage(HOLD_STATUS_MESSAGE[s], {}),
    );
    expect(labels).toEqual(['Falta documento', 'Recibido', 'En revisión', 'Liberado', 'No aprobado']);
  });
});

describe('IDs de los specs', () => {
  const spec = (f: string) => readFileSync(join(import.meta.dirname, '../../../specs/features', f), 'utf8');
  const files = readdirSync(join(import.meta.dirname, '../../../specs/features')).filter((f) => /^F[124568]-/.test(f));
  // Filas de las tablas de mensajes: "| `MSG_X` | texto |".
  const ids = new Set(files.flatMap((f) => [...spec(f).matchAll(/^\| `((?:MSG|DOC|FLAG|TIP|CARD)_[A-Z0-9_]+)` \|/gm)].map((m) => m[1])));
  // Cambio de estado del SPEC: received → submitted.
  const renamed: Record<string, CatalogId> = { MSG_CASE_STEP_RECEIVED: 'MSG_CASE_STEP_SUBMITTED' };
  it('hay tablas que leer', () => expect(ids.size).toBeGreaterThan(60));
  it.each([...ids])('%s está en el catálogo', (id) =>
    expect(CatalogIdSchema.safeParse(renamed[id ?? ''] ?? id).success).toBe(true),
  );
});

describe('neutral de plataforma', () => {
  const srcDir = join(import.meta.dirname, '../src');
  const files = readdirSync(srcDir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
  it.each(files)('%s', (f) => {
    const code = readFileSync(join(srcDir, f), 'utf8');
    expect(code).not.toMatch(/from '(node:|fs|path|yaml)/);
    expect(code).not.toMatch(/\bIntl\.|toLocale|\\p\{/);
  });
});
