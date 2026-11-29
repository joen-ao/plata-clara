import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  assertNoFreeText,
  CatalogIdSchema,
  findFreeText,
  FreeTextError,
  guardResponse,
  HoldPublicView,
  IsoDate,
  IsoDateTime,
  message,
  Money,
  NoticeCode,
  PeriodMonth,
  PublicTimelineStep,
  RenderedMessage,
  UserData,
  userData,
  userFacingResponse,
  Uuid,
} from '../src';

describe('assertNoFreeText: esquemas válidos', () => {
  interface Node { id: string; children: Node[] }
  const Node: z.ZodType<Node> = z.lazy(() => z.object({ id: Uuid, children: z.array(Node) }));
  it.each<[string, z.ZodType]>([
    ['RenderedMessage', RenderedMessage],
    ['HoldPublicView', HoldPublicView],
    ['HoldPublicView + timeline', HoldPublicView.extend({ timeline: z.array(PublicTimelineStep) })],
    ['Money', Money],
    ['UserData', z.object({ payer_name: UserData, note: userData(20).nullable() })],
    ['UserData derivado', z.object({ a: userData(20).min(2).trim().optional() })],
    ['ids y fechas', z.object({ a: Uuid, b: IsoDate, c: IsoDateTime, d: z.guid() })],
    ['regex', z.object({ a: PeriodMonth, b: NoticeCode, c: z.string().regex(/^https:\/\/\S+$/) })],
    ['enums', z.object({ a: CatalogIdSchema, b: z.literal('completed'), c: z.enum(['x', 'y']) })],
    ['escalares', z.object({ a: z.number().int(), b: z.boolean(), c: z.null(), d: z.int() })],
    ['envoltorios', z.object({ a: Uuid.nullable().optional().default(null), b: z.array(Uuid).readonly() })],
    ['colecciones', z.tuple([Uuid, z.record(z.enum(['a']), z.number()), z.set(Uuid), z.map(Uuid, z.number())])],
    ['uniones', z.union([Uuid, z.discriminatedUnion('k', [z.object({ k: z.literal('a') }), z.object({ k: z.literal('b') })])])],
    ['intersección', z.intersection(z.object({ a: Uuid }), z.object({ b: z.number() }))],
    ['preprocess', z.preprocess((v) => v, Uuid)],
    ['recursivo', Node],
  ])('%s', (_, schema) => expect(findFreeText(schema)).toEqual([]));
});

describe('assertNoFreeText: esquemas malos', () => {
  it.each<[string, z.ZodType]>([
    ['string', z.string()],
    ['string con largo', z.string().min(1).max(10)],
    ['anidado', z.object({ a: z.object({ b: z.array(z.string()) }) })],
    ['nullable', z.object({ a: z.string().nullable() })],
    ['optional', z.object({ a: z.string().optional() })],
    ['default', z.object({ a: z.string().default('x') })],
    ['catch', z.object({ a: z.string().catch('x') })],
    ['regex trivial', z.string().regex(/.*/)],
    ['regex sin anclas', z.string().regex(/[A-Z]{2}/)],
    ['regex de letras y espacios', z.string().regex(/^[A-Za-z ]+$/)],
    ['regex multilínea', z.string().regex(/^[\s\S]{1,80}$/g)],
    ['startsWith', z.string().startsWith('a')],
    ['email', z.email()],
    ['url', z.url()],
    ['unknown', z.object({ a: z.unknown() })],
    ['any', z.any()],
    ['custom', z.custom<string>()],
    ['transform', Uuid.transform((s) => `hola ${s}`)],
    ['template literal', z.templateLiteral(['a', z.string()])],
    ['looseObject', z.looseObject({ a: Uuid })],
    ['catchall', z.object({ a: Uuid }).catchall(z.string())],
    ['record con clave libre', z.record(z.string(), z.number())],
    ['record con valor libre', z.record(z.enum(['a']), z.string())],
    ['map', z.map(Uuid, z.string())],
    ['set', z.set(z.string())],
    ['tuple rest', z.tuple([Uuid], z.string())],
    ['unión', z.union([Uuid, z.string()])],
    ['unión discriminada', z.discriminatedUnion('k', [z.object({ k: z.literal('a'), t: z.string() })])],
    ['intersección', z.intersection(z.object({ a: Uuid }), z.object({ b: z.string() }))],
    ['pipe', z.pipe(z.string(), z.string())],
    ['lazy', z.lazy(() => z.object({ a: z.string() }))],
    ['literal con frase', z.literal('Tu cuenta fue marcada')],
    ['enum con frase', z.enum(['ok', 'Tu cuenta fue marcada'])],
    ['brand sin marcar', z.string().brand<'UserData'>()],
    ['meta global no cuenta', z.string().meta({ kind: 'user_data' })],
  ])('%s', (_, schema) => expect(() => assertNoFreeText(schema)).toThrow(FreeTextError));

  it('informa la ruta', () =>
    expect(findFreeText(z.object({ a: z.object({ b: z.array(z.string()) }), c: z.string() }))).toEqual(['$.a.b[]', '$.c']));
});

describe('userFacingResponse y guardResponse', () => {
  const Res = userFacingResponse({ id: Uuid, messages: z.array(RenderedMessage) });
  const ok = { id: '00000000-0000-4000-8000-000000000001', messages: [message('MSG_DOC_OK', {})] };

  it('declarar texto libre lanza', () => expect(() => userFacingResponse({ a: z.string() })).toThrow(FreeTextError));
  it('deja pasar lo válido', () => expect(guardResponse(Res, ok)).toEqual({ ok: true, data: ok }));
  it.each([{ ...ok, risk_score: 0.9 }, { ...ok, messages: [{ message_id: 'MSG_DOC_OK', fields: { x: 'texto' } }] }, null])(
    'lo inválido sale como MSG_GENERIC_ERROR sin valores',
    (v) => {
      const r = guardResponse(Res, v);
      expect(r).toMatchObject({ ok: false, error: { message_id: 'MSG_GENERIC_ERROR', fields: {} } });
      expect(JSON.stringify(r)).not.toContain('texto');
    },
  );
});
