import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mobile, type IncomeExtraction } from '@plata-clara/core';
import { CaseInput } from '@plata-clara/ai';
import { CASES, EXTRACTIONS } from '../../../../packages/ai/fixtures/demo';
import { buildCaseInput, checkDocument, sourceFor } from '@/lib/mobile/case-input';

const sql = vi.hoisted(() => ({ run: vi.fn<(...args: unknown[]) => Promise<unknown[]>>() }));
vi.mock('@/lib/server/console-db', () => ({ consoleSql: () => Object.assign((...a: unknown[]) => sql.run(...a), { unsafe: (...a: unknown[]) => sql.run(...a) }) }));
const ai = vi.hoisted(() => ({ aiFor: vi.fn() }));
vi.mock('@/lib/mobile/audit', () => ai);
const { pdfPages, toPublicExtraction } = await import('@/lib/mobile/documents');
const { asksAboutControls, explain } = await import('@/lib/mobile/notices');
const { fetchTrm, trmOrNull, trmUrl } = await import('@/lib/mobile/fx');
const { payerNoticeId } = await import('@/lib/mobile/incoming-movement');

const synthetic = (f: string) => readFileSync(new URL(`../../../../synthetic/${f}`, import.meta.url));
const extraction = (file: string): IncomeExtraction => {
  const found = EXTRACTIONS.find((e) => e.files.includes(file));
  if (!found) throw new Error(file);
  return found.output;
};
const movement = {
  id: '13000000-0000-4000-8000-000000000001', amount: 450, currency: 'USD' as const, counterparty_name: 'Brightline Studio LLC',
  counterparty_country: 'US', rail: 'ach' as const, income_source_id: null, occurred_at: '2026-12-01T15:00:00Z',
};
const source = {
  id: '16000000-0000-4000-8000-000000000001', type: 'client' as const, payer_name: 'Brightline Studio LLC', payer_country: 'US',
  amount_expected: 450, currency: 'USD' as const, periodicity: 'monthly' as const,
};
const doc = (file: string) => ({ id: '17000000-0000-4000-8000-000000000001', kind: 'invoice' as const, extraction: extraction(file) });

describe('entrada del agente del caso', () => {
  it('es byte a byte la del caso del guion, con y sin expediente', () => {
    const d = doc('invoices/factura-nov-ok.pdf');
    const { matches, result } = checkDocument(d, movement, []);
    expect(result).toBe('ok');
    const build = (s: typeof source | null) => CaseInput.parse(buildCaseInput({ movement, source: s, docs: [d], matches, discrepancies: [], userNote: null }));
    expect(build(source)).toEqual(CASES[0]?.input);
    expect(build(null)).toEqual(CASES[1]?.input);
  });
  it('la misma factura con otras marcas de confianza "high" da la misma entrada; un "low" sí la cambia', () => {
    const base = extraction('invoices/factura-nov-ok.pdf');
    const build = (field_confidence: IncomeExtraction['field_confidence']) =>
      CaseInput.parse(
        buildCaseInput({
          movement, source: null, docs: [{ ...doc('invoices/factura-nov-ok.pdf'), extraction: { ...base, field_confidence } }],
          matches: CASES[1]?.input.matches ?? [], discrepancies: [], userNote: null,
        }),
      );
    expect(build({ amount: 'high', currency: 'high', periodicity: 'high' })).toEqual(CASES[1]?.input);
    expect(build({})).toEqual(CASES[1]?.input);
    expect(build({ beneficiary_name: 'low' }).documents[0]?.extraction?.field_confidence).toMatchObject({ beneficiary_name: 'low' });
    expect(build({ amount: 'low' }).documents[0]?.extraction?.field_confidence).toMatchObject({ amount: 'low' });
  });
  it('no arrastra columnas de más del expediente ni del movimiento', () => {
    const extra = { ...source, status: 'accepted', risk: 9 };
    const input = buildCaseInput({ movement: { ...movement, scenario_tag: 'x' } as typeof movement, source: extra, docs: [], matches: [], discrepancies: [], userNote: null });
    expect(() => CaseInput.parse(input)).not.toThrow();
  });
  it('monto, nombre, periodo e ilegible', () => {
    const check = (file: string) => checkDocument(doc(file), movement, []);
    expect(check('invoices/factura-nov-mal.pdf')).toMatchObject({ result: 'mismatch', discrepancies: [{ code: 'AMOUNT' }], matches: [{ field: 'NAME' }] });
    expect(check('invoices/factura-otro-nombre.pdf')).toMatchObject({ result: 'mismatch', discrepancies: [{ code: 'NAME' }] });
    expect(check('invoices/factura-oct.pdf')).toMatchObject({ result: 'mismatch', discrepancies: [{ code: 'PERIOD' }] });
    expect(checkDocument({ ...doc('invoices/factura-nov-ok.pdf'), extraction: null }, movement, [])).toMatchObject({
      result: 'unreadable', matches: [], messages: [{ message_id: 'MSG_DOC_UNREADABLE' }],
    });
  });
  it('expediente: manda el asociado; si no, el nombre', () => {
    const other = { ...source, id: '16000000-0000-4000-8000-000000000002', payer_name: 'Otro Pagador' };
    expect(sourceFor(movement, [other, source])?.id).toBe(source.id);
    expect(sourceFor({ ...movement, income_source_id: other.id }, [other, source])?.id).toBe(other.id);
    expect(sourceFor(movement, [other])).toBeNull();
  });
});

describe('extracción pública', () => {
  it('lo ausente, lo dudoso y la moneda que no se admite quedan en incomplete', () => {
    const e = { ...extraction('contracts/brightline-yorgelis.pdf'), currency: 'EUR', field_confidence: { amount: 'low' as const } };
    const p = mobile.ExtractionPublic.parse(toPublicExtraction(e));
    expect(p.currency).toBeNull();
    expect(p.incomplete).toEqual(['amount', 'currency', 'period_label']);
  });
  it('con sospecha de inyección todos los campos se revisan', () => {
    const p = toPublicExtraction(extraction('injection/contrato-inyectado.pdf'));
    expect(p.incomplete).toEqual(mobile.ExtractionField.options);
  });
  it('cuenta páginas de PDF', () => {
    expect(pdfPages(synthetic('invoices/factura-nov-ok.pdf'))).toBeLessThanOrEqual(5);
    expect(pdfPages(Buffer.from('%PDF-1.4 << /Type /Pages /Count 9 >>'))).toBe(9);
    expect(pdfPages(Buffer.from('/Type /Page\n'.repeat(6)))).toBe(6);
  });
});

describe('avisos', () => {
  it('la pregunta se desvía; el SMS falso del guion no', () => {
    expect(asksAboutControls('¿mi cuenta tiene un reporte?')).toBe(true);
    expect(asksAboutControls('me reportaron a la UIAF')).toBe(true);
    expect(asksAboutControls('¿por qué me bloquearon la cuenta?')).toBe(true);
    for (const f of ['llave-bloqueada', 'acepta-transferencia', 'whatsapp-soporte', 'codigo-robado']) {
      expect(asksAboutControls(synthetic(`sms/${f}.txt`).toString('utf8')), f).toBe(false);
    }
  });
  it('id de aviso estable por movimiento y UUID válido', () => {
    const id = payerNoticeId(movement.id);
    expect(id).toBe(payerNoticeId(movement.id.toUpperCase()));
    expect(id).not.toBe(payerNoticeId(source.id));
  });
});

describe('explicación', () => {
  const text = 'Su llave sera bloqueada hoy, entre a http://premio.test y confirme su codigo';
  const user = { id: movement.id, db: {} as never };
  const token = source.id;
  const flags = [{ r: true }];
  const prepare = (recorded: () => Promise<unknown[]>) =>
    sql.run.mockReset().mockResolvedValueOnce([{ res: { verification_id: source.id, text } }]).mockImplementationOnce(recorded);
  const audit = { last: () => null };
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  const fixed = () => ({
    fallback: true, tips: ['TIP_OPEN_APP', 'TIP_NO_CODES', 'TIP_NO_LINKS'],
    flags: ['FLAG_LINK', 'FLAG_URGENCY', 'FLAG_ASKS_CODE', 'FLAG_THREAT_BLOCK'].map((flag_id) => ({ flag_id, spans: [{ start: expect.any(Number) as number, end: expect.any(Number) as number }] })),
  });
  it.each([
    ['no se puede crear', () => { throw new Error('config'); }],
    ['lanza', () => ({ ...audit, explainScam: () => Promise.reject(new Error('x')) })],
    ['cae sin banderas', () => ({ ...audit, explainScam: async () => ({ explanation: { flags: [], tips: [], fallback: true }, meta: {} }) })],
  ])('si la IA %s: reglas fijas con posiciones, consejos y fallback', async (_, make) => {
    ai.aiFor.mockImplementation(make);
    prepare(async () => flags);
    const r = mobile.ExplainRes.parse(await explain(user, token));
    expect(r).toEqual(fixed());
    expect(text.slice(r.flags[0]?.spans[0]?.start, r.flags[0]?.spans[0]?.end)).toBe('http://premio.test');
  });
  it('si no se pueden anotar las banderas, la explicación igual sale', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    ai.aiFor.mockImplementation(() => { throw new Error('config'); });
    prepare(() => Promise.reject(new Error('base caída')));
    expect(await explain(user, token)).toEqual(fixed());
  });
  it('espera a la IA casi 8 s: nada la corta antes y la ruta da margen', async () => {
    vi.useFakeTimers();
    const explanation = { flags: [{ flag_id: 'FLAG_WHATSAPP', spans: [] }], tips: ['TIP_OPEN_APP'], fallback: false };
    ai.aiFor.mockReturnValue({ ...audit, explainScam: () => new Promise((ok) => setTimeout(() => ok({ explanation, meta: {} }), 7_900)) });
    prepare(async () => flags);
    let out: unknown = null;
    const pending = explain(user, token).then((r) => (out = r));
    await vi.advanceTimersByTimeAsync(7_800);
    expect(out).toBeNull();
    await vi.advanceTimersByTimeAsync(200);
    await pending;
    expect(out).toEqual(explanation);
    const route = readFileSync(new URL('../../app/api/notices/explain/route.ts', import.meta.url), 'utf8');
    expect(Number(/maxDuration = (\d+)/.exec(route)?.[1])).toBeGreaterThanOrEqual(12);
  });
});

describe('TRM', () => {
  const URL_OK = 'https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1';
  const reply = (body: unknown, init?: ResponseInit) => vi.fn<typeof fetch>(async () => Response.json(body, init));
  it('solo https y datos.gov.co', () => {
    expect(trmUrl(URL_OK)?.hostname).toBe('www.datos.gov.co');
    for (const u of [undefined, '', 'nada', 'http://www.datos.gov.co/x', 'https://datos.gov.co.evil.test/', 'https://evil.test/?datos.gov.co', 'https://datos.gov.co@evil.test/', 'https://u:p@datos.gov.co/', 'https://datos.gov.co:8443/', 'https://127.0.0.1/']) {
      expect(trmUrl(u), String(u)).toBeNull();
    }
  });
  it('sin URL no sale a la red', async () => {
    const f = reply([]);
    expect(await fetchTrm('', f)).toBeNull();
    expect(await fetchTrm('https://evil.test/', f)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
  it('valida lo que llega y toma la fecha más reciente', async () => {
    const day = (d: string, valor: unknown) => ({ valor, vigenciadesde: `${d}T00:00:00.000` });
    const f = reply([day('2026-11-27', '3990.10'), day('2026-11-28', '4001.55')]);
    expect(await fetchTrm(URL_OK, f)).toEqual({ value: 4001.55, date: '2026-11-28' });
    expect(f.mock.calls[0]?.[1]).toMatchObject({ redirect: 'error' });
    for (const bad of [[], {}, [day('2026-11-28', '-1')], [day('2026-11-28', 'abc')], [{ valor: '4000' }], 'x']) {
      expect(await fetchTrm(URL_OK, reply(bad))).toBeNull();
    }
    expect(await fetchTrm(URL_OK, reply([], { status: 500 }))).toBeNull();
    expect(await fetchTrm(URL_OK, vi.fn(async () => Promise.reject(new Error('sin red'))))).toBeNull();
  });
  const db = (row: unknown) => {
    const q = { select: () => q, eq: () => q, limit: async () => ({ data: row ? [row] : [], error: null }) };
    return { from: () => q } as never;
  };
  const stub = (f: () => Promise<Response>) => { vi.stubEnv('TRM_SOURCE_URL', URL_OK); vi.stubGlobal('fetch', vi.fn(f)); };
  const placeholder = { value: 4000, as_of: '2000-01-01', source: 'placeholder' };
  const old = { value: 3990.1, as_of: '2000-01-03', source: 'datos.gov.co' };
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks(); });
  it('para el envío: trae la real con su vigenciadesde aunque no se pueda guardar; la inventada nunca', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const live = () => Promise.resolve(Response.json([{ valor: '4001.55', vigenciadesde: '2026-11-28T00:00:00.000' }]));
    for (const save of [() => Promise.resolve([]), () => Promise.reject(new Error('base caída'))]) {
      stub(live);
      sql.run.mockReset().mockImplementation(save);
      expect(await trmOrNull(db(placeholder))).toEqual({ value: 4001.55, date: '2026-11-28' });
    }
    stub(() => Promise.reject(new Error('sin red')));
    expect(await trmOrNull(db(placeholder))).toBeNull();
    expect(await trmOrNull(db(null))).toBeNull();
    expect(await trmOrNull(db(old))).toEqual({ value: 3990.1, date: '2000-01-03' });
    expect(await trmOrNull({ from: () => { throw new Error('base caída'); } } as never)).toBeNull();
  });
  it('una fuente que no responde se corta a los 2 s', async () => {
    stub(() => new Promise(() => undefined));
    vi.stubGlobal('fetch', vi.fn((_: unknown, init?: RequestInit) => new Promise((_ok, no) => init?.signal?.addEventListener('abort', () => no(new Error('abort'))))));
    const t = performance.now();
    expect(await trmOrNull(db(old))).toEqual({ value: 3990.1, date: '2000-01-03' });
    expect(performance.now() - t).toBeLessThan(2_600);
  });
});
