import { mobile } from '@plata-clara/core';
import { describe, expect, it } from 'vitest';
import { checkSend, parseAmount } from '../lib/amount';
import { chunkedStorage } from '../lib/chunked-storage';
import { checkFile } from '../lib/file-type';
import { segments } from '../lib/highlight';
import { buildIncomeRequest, initialForm, toComplete } from '../lib/income-form';
import { noticeTarget } from '../lib/notice';

describe('montos', () => {
  it.each([['450', 450], ['450,5', 450.5], ['450.50', 450.5], ['1.234', 1234], ['1.234,50', 1234.5], [' 100 ', 100]])('%s', (raw, v) => expect(parseAmount(raw)).toBe(v));
  it.each(['', '0', '-5', 'abc', '1,2,3', '10.005,1234', '1e3', '450,555', '$100', 'Infinity'])('no acepta %s', (raw) => expect(parseAmount(raw)).toBeNull());
  const accepts = (amount_usd: number) => mobile.RemittancePreviewReq.safeParse({ amount_usd, beneficiary_id: 'seed-mama' }).success;
  it('envío: vacío, inválido, sin saldo, fuera del contrato y bien', () => {
    expect(checkSend('', 500, accepts)).toEqual({ ok: false, reason: 'empty' });
    expect(checkSend('x', 500, accepts)).toEqual({ ok: false, reason: 'invalid' });
    expect(checkSend('500,01', 500, accepts)).toEqual({ ok: false, reason: 'funds' });
    expect(checkSend('500', 500, accepts)).toEqual({ ok: true, value: 500 });
    expect(checkSend('1001', 5000, accepts)).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('sesión en SecureStore', () => {
  const setup = () => {
    const map = new Map<string, string>();
    const store = chunkedStorage({
      get: async (k) => map.get(k) ?? null,
      set: async (k, v) => {
        if (v.length > 2048) throw new Error('SIZE');
        map.set(k, v);
      },
      remove: async (k) => void map.delete(k),
    });
    return { map, store };
  };
  it('parte valores grandes y los recompone, también con tildes', async () => {
    const { store } = setup();
    const value = JSON.stringify({ token: 'á'.repeat(3000), b: '%' });
    await store.setItem('s', value);
    expect(await store.getItem('s')).toBe(value);
  });
  it('al achicarse no deja restos y al borrar queda limpio', async () => {
    const { map, store } = setup();
    await store.setItem('s', 'x'.repeat(5000));
    await store.setItem('s', 'corto');
    expect([...map.keys()].sort()).toEqual(['s.0', 's.n']);
    await store.removeItem('s');
    expect(map.size).toBe(0);
  });
  it('una sesión incompleta cuenta como sin sesión', async () => {
    const { map, store } = setup();
    await store.setItem('s', 'x'.repeat(5000));
    map.delete('s.1');
    expect(await store.getItem('s')).toBeNull();
  });
});

describe('resaltado', () => {
  it('une los que se cruzan y descarta los que se salen', () => {
    expect(segments('abcdef', [{ start: 1, end: 3 }, { start: 2, end: 4 }, { start: 5, end: 99 }])).toEqual([
      { text: 'a', marked: false }, { text: 'bcd', marked: true }, { text: 'ef', marked: false },
    ]);
  });
  it('siempre reconstruye el mensaje', () => {
    const text = 'BELO: su llave Bre-B sera bloqueada hoy';
    expect(segments(text, [{ start: 0, end: 4 }, { start: 35, end: text.length }]).map((s) => s.text).join('')).toBe(text);
    expect(segments(text, [])).toEqual([{ text, marked: false }]);
  });
});

describe('archivos', () => {
  const buf = (...b: number[]) => new Uint8Array([...b, 0, 0, 0, 0, 0]).buffer;
  it('reconoce por contenido', () => {
    expect(checkFile(buf(0xff, 0xd8, 0xff))).toEqual({ ok: true, mime: 'image/jpeg' });
    expect(checkFile(buf(0x25, 0x50, 0x44, 0x46))).toEqual({ ok: true, mime: 'application/pdf' });
    expect(checkFile(buf(1, 2, 3, 4))).toEqual({ ok: false, reason: 'format' });
    expect(checkFile(new ArrayBuffer(11 * 1024 * 1024))).toEqual({ ok: false, reason: 'too_big' });
  });
});

describe('formulario del expediente', () => {
  const extraction = mobile.ExtractionPublic.parse({
    doc_kind: 'contract', payer_name: 'Brightline Studio LLC', payer_country: 'US', amount: 450, currency: 'USD', periodicity: 'monthly',
    issue_date: null, valid_from: '2026-06-01', valid_to: null, period_label: null, incomplete: ['valid_to', 'amount'],
  });
  const draft = { type: 'client' as const, extraction, messageId: 'MSG_FILE_REVIEW' as const };
  it('marca lo que la lectura dejó incompleto', () => {
    const form = initialForm(draft);
    expect([...toComplete(draft, form)].sort()).toEqual(['amount', 'valid_to']);
    expect(form.valid_to).toBe('');
  });
  it('nunca inventa: sin lectura todo queda por completar', () => {
    const empty = { type: 'family' as const, messageId: 'MSG_FILE_REVIEW' as const };
    const form = initialForm(empty);
    expect(form.payer_name).toBe('');
    expect(toComplete(empty, form).has('relationship')).toBe(true);
    const req = buildIncomeRequest(empty, form);
    expect(!req.ok && req.fields.has('payer_name') && req.fields.has('payer_country')).toBe(true);
  });
  it('arma la petición sin `status` y valida fechas y monto', () => {
    const form = initialForm(draft);
    const req = buildIncomeRequest(draft, form);
    expect(req.ok && req.body).toMatchObject({ type: 'client', amount_expected: 450, valid_from: '2026-06-01' });
    expect(req.ok && 'status' in req.body).toBe(false);
    const bad = buildIncomeRequest(draft, { ...form, amount: 'abc', valid_to: 'mañana' });
    expect(!bad.ok && [...bad.fields].sort()).toEqual(['amount', 'valid_to']);
    const swapped = buildIncomeRequest(draft, { ...form, valid_to: '2026-01-01' });
    expect(!swapped.ok && [...swapped.fields]).toEqual(['valid_to']);
  });
});

describe('destino de un aviso', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  const notice = (message_id: 'MSG_PAYER_UNEXPECTED' | 'MSG_CASE_SENT', type: 'hold' | 'movement' | 'transfer') =>
    mobile.NoticePublic.parse({ id, message: { message_id, fields: message_id === 'MSG_PAYER_UNEXPECTED' ? { payer_name: 'Carla' } : {} }, code: 'MANGO-42', sent_at: '2026-12-01T10:00:00Z', read: false, related_entity: { type, id } });
  it('solo rutas propias', () => {
    expect(noticeTarget(notice('MSG_CASE_SENT', 'hold'))).toBe(`/retencion/${id}`);
    expect(noticeTarget(notice('MSG_PAYER_UNEXPECTED', 'movement'))).toBe(`/avisos/pagador/${id}`);
    expect(noticeTarget(notice('MSG_CASE_SENT', 'movement'))).toBeNull();
  });
});
