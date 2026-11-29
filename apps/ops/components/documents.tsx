'use client';
import { useRef, useState } from 'react';
import { api } from '@/lib/api-client';
import { COPY } from '@/lib/copy';
import { dateTime, period } from '@/lib/format';
import { DocumentUrlRes, type DocumentView } from '@/lib/schemas';
import { Badge, cx, Icon } from './ui';

const HIDDEN = new Set(['field_confidence', 'injection_suspected', 'doc_kind']);

const show = (key: string, v: unknown): string => {
  if (v === null || v === undefined) return '—';
  if (key === 'periodicity' && typeof v === 'string') return (COPY.periodicity as Record<string, string>)[v] ?? v;
  if (key === 'period_label' && typeof v === 'string') return period(v);
  if (typeof v === 'number') return new Intl.NumberFormat('es-CO').format(v);
  return typeof v === 'string' ? v : JSON.stringify(v);
};

export function DocumentCard({ doc }: { doc: DocumentView }) {
  const fields = Object.entries(doc.extraction ?? {}).filter(([k, v]) => !HIDDEN.has(k) && v !== null);
  const confidence = doc.extraction?.['field_confidence'];
  const isLow = (k: string) => typeof confidence === 'object' && confidence !== null && (confidence as Record<string, unknown>)[k] === 'low';
  return (
    <article className="rounded-md border border-line">
      <header className="flex flex-wrap items-center gap-2 px-3 py-2">
        <h3 className="font-medium">{COPY.docKind[doc.kind]}</h3>
        <Badge tone={doc.extraction_status === 'done' ? 'neutral' : 'warn'}>{COPY.extractionStatus[doc.extraction_status]}</Badge>
        <time dateTime={doc.created_at} className="text-xs text-muted">{dateTime(doc.created_at)}</time>
        <a href={`/api/console/documents/${doc.id}/file`} target="_blank" rel="noreferrer noopener" className="ml-auto text-sm font-medium text-accent underline underline-offset-4">
          {COPY.detail.openFile}
        </a>
      </header>
      {doc.injection_suspected ? (
        <p className="flex items-center gap-2 bg-warn-soft px-3 py-1.5 text-sm text-warn">{Icon.warn}{COPY.detail.injection}</p>
      ) : null}
      {fields.length > 0 ? (
        <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-line px-3 py-2">
          {fields.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{COPY.field[k] ?? k}</dt>
              <dd className="min-w-0 text-right break-words">
                {isLow(k) ? <Badge tone="warn" className="mr-2">{COPY.detail.lowConfidence}</Badge> : null}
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
    <details className="border-t border-line" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary className="px-3 py-2 text-sm font-medium text-muted">{COPY.detail.preview}</summary>
      {state.url ? (
        doc.mime === 'application/pdf' ? (
          <iframe src={state.url} title={title} className="h-96 w-full border-t border-line" />
        ) : (
          // URL firmada y temporal: next/image no aporta y la dejaría en su caché.
          <img src={state.url} alt={title} className="max-h-96 w-full border-t border-line object-contain" />
        )
      ) : (
        <p role="status" className={cx('px-3 pb-2 text-sm', state.failed ? 'text-danger' : 'text-muted')}>
          {state.failed ? COPY.detail.fileUnavailable : state.open ? COPY.detail.fileLoading : ''}
        </p>
      )}
    </details>
  );
}
