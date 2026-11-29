import { mobile, Uuid } from '@plata-clara/core';
import type { z } from 'zod';

export type ErrorId = z.infer<typeof mobile.MobileError>['error'];

/** Todo fallo llega a la pantalla como un ID del catálogo. */
export class ApiError extends Error {
  constructor(readonly messageId: ErrorId, readonly status: number | null = null) {
    super(messageId);
    this.name = 'ApiError';
  }
}
export const errorIdOf = (e: unknown): ErrorId => (e instanceof ApiError ? e.messageId : 'MSG_GENERIC_ERROR');

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export interface ApiDeps {
  baseUrl: string;
  supabaseUrl: string;
  getToken: () => Promise<string | null>;
  fetch: FetchLike;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT = 12_000;
const AI_TIMEOUT = 30_000;
/** Más que el límite del servidor (8 s): así sus banderas fijas alcanzan a llegar. */
const EXPLAIN_TIMEOUT = 12_000;

/** El archivo solo viaja al Storage propio: se conserva ruta y firma, nunca el host recibido. */
export const storageUrl = (signedUrl: string, supabaseUrl: string): string => {
  const path = /^https?:\/\/[^/]+(\/.*)$/.exec(signedUrl)?.[1];
  if (path === undefined || !path.startsWith('/storage/v1/')) throw new ApiError('MSG_GENERIC_ERROR');
  return `${supabaseUrl.replace(/\/+$/, '')}${path}`;
};

export const createApi = (deps: ApiDeps) => {
  /** Corta la espera y traduce los fallos de red. El tiempo cubre también la lectura del cuerpo. */
  const send = async <T>(url: string, init: RequestInit, timeoutMs: number, read: (r: Response) => Promise<T>): Promise<T> => {
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, timeoutMs);
    try {
      let res: Response;
      try {
        res = await deps.fetch(url, { ...init, signal: ctrl.signal });
      } catch {
        throw new ApiError(timedOut ? 'MSG_GENERIC_ERROR' : 'MSG_OFFLINE');
      }
      return await read(res);
    } finally {
      clearTimeout(timer);
    }
  };

  const request = async <T>(method: 'GET' | 'POST', path: string, read: (r: Response) => Promise<T>, body?: unknown, timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT): Promise<T> => {
    const token = await deps.getToken();
    if (token === null) throw new ApiError('MSG_GENERIC_ERROR', 401);
    const init: RequestInit = {
      method,
      headers: { accept: 'application/json', authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    };
    return send(`${deps.baseUrl.replace(/\/+$/, '')}${path}`, init, timeoutMs, async (res) => {
      if (!res.ok) {
        const parsed = mobile.MobileError.safeParse(await res.json().catch(() => null));
        throw new ApiError(parsed.success ? parsed.data.error : 'MSG_GENERIC_ERROR', res.status);
      }
      return read(res);
    });
  };

  /** Un campo de más invalida la respuesta entera: no se muestra nada que el contrato no declare. */
  const json = <S extends z.ZodType>(schema: S) => async (res: Response): Promise<z.output<S>> => {
    const parsed = schema.safeParse(await res.json().catch(() => undefined));
    if (!parsed.success) throw new ApiError('MSG_GENERIC_ERROR', res.status);
    return parsed.data;
  };
  const body = <S extends z.ZodType>(schema: S, value: z.input<S>): z.output<S> => {
    const parsed = schema.safeParse(value);
    if (!parsed.success) throw new ApiError('MSG_GENERIC_ERROR');
    return parsed.data;
  };
  const get = <S extends z.ZodType>(path: string, res: S) => request('GET', path, json(res));
  const post = <Q extends z.ZodType, S extends z.ZodType>(path: string, req: Q, value: z.input<Q>, res: S, timeoutMs?: number) =>
    Promise.resolve().then(() => request('POST', path, json(res), body(req, value), timeoutMs));
  const id = (value: string): string => {
    const parsed = Uuid.safeParse(value);
    if (!parsed.success) throw new ApiError('MSG_GENERIC_ERROR', 404);
    return parsed.data;
  };
  const withId = <T>(value: string, run: (safe: string) => Promise<T>): Promise<T> => Promise.resolve().then(() => run(id(value)));

  return {
    uploadUrl: (v: z.input<typeof mobile.UploadUrlReq>) => post('/api/documents/upload-url', mobile.UploadUrlReq, v, mobile.UploadUrlRes),
    /** PUT de los bytes originales, sin volver a codificarlos. */
    putBytes: (signedUrl: string, bytes: ArrayBuffer, mime: string) =>
      Promise.resolve().then(() =>
        send(storageUrl(signedUrl, deps.supabaseUrl), { method: 'PUT', headers: { 'content-type': mime }, body: bytes }, AI_TIMEOUT, async (res) => {
          if (!res.ok) throw new ApiError('MSG_GENERIC_ERROR', res.status);
        }),
      ),
    extract: (documentId: string) => withId(documentId, (d) => request('POST', `/api/documents/${d}/extract`, json(mobile.ExtractRes), undefined, AI_TIMEOUT)),
    declare: (v: z.input<typeof mobile.DeclareReq>) => post('/api/income-sources/declare', mobile.DeclareReq, v, mobile.DeclareRes, AI_TIMEOUT),
    incomeSources: () => get('/api/income-sources', mobile.IncomeSourcesRes),
    createIncomeSource: (v: z.input<typeof mobile.IncomeSourceReq>) => post('/api/income-sources', mobile.IncomeSourceReq, v, mobile.IncomeSourceRes),
    contactFromMovement: (v: z.input<typeof mobile.FromMovementReq>) => post('/api/trusted-contacts/from-movement', mobile.FromMovementReq, v, mobile.FromMovementRes),
    movements: () => get('/api/movements', mobile.MovementsRes),
    holds: () => get('/api/holds', mobile.HoldsRes),
    hold: (holdId: string) => withId(holdId, (h) => get(`/api/holds/${h}`, mobile.HoldDetailRes)),
    holdDocument: (holdId: string, v: z.input<typeof mobile.HoldDocumentReq>) =>
      withId(holdId, (h) => post(`/api/holds/${h}/documents`, mobile.HoldDocumentReq, v, mobile.HoldDocumentRes, AI_TIMEOUT)),
    holdSubmit: (holdId: string, v: z.input<typeof mobile.HoldSubmitReq>) =>
      withId(holdId, (h) => post(`/api/holds/${h}/submit`, mobile.HoldSubmitReq, v, mobile.HoldSubmitRes, AI_TIMEOUT)),
    notices: () => get('/api/notices', mobile.NoticesRes),
    readNotice: (noticeId: string) => withId(noticeId, (n) => request('POST', `/api/notices/${n}/read`, async () => undefined)),
    verify: (v: z.input<typeof mobile.VerifyReq>) => post('/api/notices/verify', mobile.VerifyReq, v, mobile.VerifyRes),
    explain: (v: z.input<typeof mobile.ExplainReq>) => post('/api/notices/explain', mobile.ExplainReq, v, mobile.ExplainRes, EXPLAIN_TIMEOUT),
    moneySummary: () => get('/api/money/summary', mobile.MoneySummaryRes),
    confirmSavings: (v: z.input<typeof mobile.SavingsConfirmReq>) => post('/api/savings/confirm', mobile.SavingsConfirmReq, v, mobile.SavingsConfirmRes),
    previewRemittance: (v: z.input<typeof mobile.RemittancePreviewReq>) => post('/api/remittances/preview', mobile.RemittancePreviewReq, v, mobile.RemittancePreviewRes),
    confirmRemittance: (v: z.input<typeof mobile.RemittanceConfirmReq>) => post('/api/remittances/confirm', mobile.RemittanceConfirmReq, v, mobile.RemittanceConfirmRes),
    demoEvent: (v: z.input<typeof mobile.DemoEventReq>) => post('/api/demo/events', mobile.DemoEventReq, v, mobile.DemoEventRes),
    demoStatus: () => get('/api/demo/status', mobile.DemoStatusRes),
  };
};
export type Api = ReturnType<typeof createApi>;
