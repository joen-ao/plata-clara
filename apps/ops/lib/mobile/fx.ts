import 'server-only';
import { z } from 'zod';
import { bogotaParts, IsoDate, userFacingResponse } from '@plata-clara/core';
import { consoleSql } from '../server/console-db';
import { MobileHttpError } from './errors';
import type { UserDb } from './session';
import { first } from './db';

export const FxTrmRes = userFacingResponse({
  trm: z.number().positive().max(100_000),
  date: IsoDate,
  source: z.literal('datos.gov.co'),
  cached: z.boolean(),
});

const TIMEOUT_MS = 2_000;
const HOSTS = new Set(['datos.gov.co', 'www.datos.gov.co']);
/** Forma publicada en datos.gov.co (32sa-8pi3): texto, con la fecha sin zona. Verificado el 2026-11-29. */
const Source = z
  .array(
    z.object({
      valor: z.coerce.number().positive().max(100_000),
      vigenciadesde: z.string().regex(/^\d{4}-\d{2}-\d{2}/).transform((s) => s.slice(0, 10)).pipe(IsoDate),
    }),
  )
  .min(1)
  .max(10);

/** Solo https y solo datos.gov.co, sin credenciales ni puerto raro. Vacío o inválido = no se sale a la red. */
export function trmUrl(raw: string | undefined): URL | null {
  if (!raw) return null;
  const url = URL.parse(raw);
  return url?.protocol === 'https:' && HOSTS.has(url.hostname) && url.port === '' && url.username === '' && url.password === '' ? url : null;
}

export async function fetchTrm(raw = process.env['TRM_SOURCE_URL'], fetcher: typeof fetch = fetch): Promise<{ value: number; date: string } | null> {
  const url = trmUrl(raw);
  if (!url) return null;
  try {
    const res = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'error', cache: 'no-store', headers: { accept: 'application/json' } });
    if (!res.ok || Number(res.headers.get('content-length') ?? 0) > 100_000) return null;
    const list = Source.parse(await res.json()).sort((a, b) => b.vigenciadesde.localeCompare(a.vigenciadesde));
    const [latest] = list;
    return latest ? { value: latest.valor, date: latest.vigenciadesde } : null;
  } catch {
    return null;
  }
}

const CacheRow = z.object({ value: z.number().positive(), as_of: IsoDate, source: z.enum(['datos.gov.co', 'placeholder']) });

/** Lo guardado, solo si es un dato público de verdad. El valor sembrado es inventado y nunca sale. */
export async function cachedTrm(db: UserDb): Promise<{ value: number; date: string } | null> {
  const row = first(CacheRow, await db.from('fx_cache').select('value, as_of, source').eq('pair', 'USD/COP').limit(1));
  return row?.source === 'datos.gov.co' ? { value: row.value, date: row.as_of } : null;
}

const today = () => {
  const { year, month, day } = bogotaParts(new Date().toISOString());
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

/** Para mostrarla junto a otra cosa: la trae si hace falta (2 s como mucho) y nunca lanza. */
export const trmOrNull = (db: UserDb): Promise<{ value: number; date: string } | null> =>
  trm(db).then(
    (t) => ({ value: t.trm, date: t.date }),
    () => null,
  );

export async function trm(db: UserDb): Promise<z.input<typeof FxTrmRes>> {
  const cached = await cachedTrm(db);
  const live = cached && cached.date >= today() ? null : await fetchTrm();
  if (live) {
    // Guardarla es para la próxima vez: si falla, el dato traído sigue siendo bueno.
    await consoleSql()`insert into public.fx_cache (pair, value, as_of, source, fetched_at)
      values ('USD/COP', ${live.value}, ${live.date}, 'datos.gov.co', now())
      on conflict (pair) do update set value = excluded.value, as_of = excluded.as_of, source = excluded.source, fetched_at = excluded.fetched_at`.catch(
      (e: unknown) => {
        console.error('[mobile] TRM sin guardar:', e instanceof Error ? e.name : 'desconocido');
      },
    );
    return { trm: live.value, date: live.date, source: 'datos.gov.co', cached: false };
  }
  if (!cached) throw new MobileHttpError(503);
  return { trm: cached.value, date: cached.date, source: 'datos.gov.co', cached: true };
}
