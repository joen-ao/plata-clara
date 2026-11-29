'use client';
import { useRef, useState } from 'react';
import { api } from '@/lib/api-client';
import { COPY } from '@/lib/copy';
import { dateTime, period } from '@/lib/format';
import { DocumentUrlRes, type DocumentView } from '@/lib/schemas';
import { Badge, cx, Icon, Note, pill } from './ui';

const HIDDEN = new Set(['field_confidence', 'injection_suspected', 'doc_kind']);

const show = (key: string, v: unknown): string => {
  if (v === null || v === undefined) return '—';
  if (key === 'periodicity' && typeof v === 'string') return (COPY.periodicity as Record<string, string>)[v] ?? v;
  if (key === 'period_label' && typeof v === 'string') return period(v);
  if (typeof v === 'number') return new Intl.NumberFormat('es-CO').format(v);
  return typeof v === 'string' ? v : JSON.stringify(v);
};

/** `label`: versión incrustada en la tarjeta del expediente, sobre gris y con los campos a dos columnas. */
export function DocumentCard({ doc, label }: { doc: DocumentView; label?: string }) {
  const fields = Object.entries(doc.extraction ?? {}).filter(([k, v]) => !HIDDEN.has(k) && v !== null);
  const confidence = doc.extraction?.['field_confidence'];
  const isLow = (k: string) => typeof confidence === 'object' && confidence !== null && (confidence as Record<string, unknown>)[k] === 'low';
  return (
    <article className={cx('flex min-w-0 flex-col gap-3', label ? 'rounded-tile bg-sunken px-[18px] py-4' : 'rounded-card bg-surface p-5 sm:px-[22px]')}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-60 flex-wrap items-center gap-x-3 gap-y-1">
          {label ? <p className="w-full text-[13px] text-muted">{label}</p> : null}
          <h3 className="t-card">{COPY.docKind[doc.kind]}</h3>
          <Badge tone={doc.extraction_status === 'done' ? 'accent' : 'warn'}>{COPY.extractionStatus[doc.extraction_status]}</Badge>
          <time dateTime={doc.created_at} className="text-[13px] text-muted">{dateTime(doc.created_at)}</time>
        </div>
        <a href={`/api/console/documents/${doc.id}/file`} target="_blank" rel="noreferrer noopener" className={cx(pill, 'bg-accent-soft text-accent-strong hover:bg-accent-off')}>
          {COPY.detail.openFile}
        </a>
      </header>
      {doc.injection_suspected ? <Note tone="warn">{COPY.detail.injection}</Note> : null}
      {fields.length > 0 ? (
        <dl className={cx('grid gap-x-10 gap-y-2.5', label && 'xl:grid-cols-2')}>
          {fields.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-muted">{COPY.field[k] ?? k}</dt>
              <dd className="min-w-0 text-right font-semibold break-words">
                {isLow(k) ? <Badge tone="warn" small className="mr-2">{COPY.detail.lowConfidence}</Badge> : null}
                {show(k, v)}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      <Preview doc={doc} />
    </article>
  );
}

/** La URL se pide al desplegar (dura 60 s) y se descarta al cerrar: cada apertura firma de nuevo. */
function Preview({ doc }: { doc: DocumentView }) {
  const [state, setState] = useState<{ open: boolean; url: string | null; failed: boolean }>({ open: false, url: null, failed: false });
  const turn = useRef(0);
  const toggle = (open: boolean) => {
    const mine = ++turn.current;
    setState({ open, url: null, failed: false });
    if (!open) return;
    api(`/api/console/documents/${doc.id}/file`, DocumentUrlRes, {}).then(
      (r) => mine === turn.current && setState({ open: true, url: r.signed_url, failed: false }),
      () => mine === turn.current && setState({ open: true, url: null, failed: true }),
    );
  };
  const title = COPY.docKind[doc.kind];
  return (
    <details className="group" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary className="inline-flex min-h-6 list-none items-center gap-1.5 rounded-full font-semibold text-accent hover:text-accent-strong [&::-webkit-details-marker]:hidden">
        {Icon.chevron}
        {COPY.detail.preview}
      </summary>
      {state.url ? (
        doc.mime === 'application/pdf' ? (
          <iframe src={state.url} title={title} className="mt-3 h-96 w-full rounded-tile bg-sunken" />
        ) : (
          // URL firmada y temporal: next/image no aporta y la dejaría en su caché.
          <img src={state.url} alt={title} className="mt-3 max-h-96 w-full rounded-tile bg-sunken object-contain" />
        )
      ) : (
        <p role="status" className={cx('mt-2 text-[13px]', state.failed ? 'font-medium text-danger' : 'text-muted')}>
          {state.failed ? COPY.detail.fileUnavailable : state.open ? COPY.detail.fileLoading : ''}
        </p>
      )}
    </details>
  );
}
