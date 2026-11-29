'use client';
import { useState, type ReactNode } from 'react';
import { Dialog } from '@/components/dialog';
import { DocumentCard } from '@/components/documents';
import { SourceFacts } from '@/components/source-facts';
import { Badge, Button, cx, Empty, EmptyCard, Note } from '@/components/ui';
import { usePoll } from '@/components/use-poll';
import { api } from '@/lib/api-client';
import { COPY } from '@/lib/copy';
import { dateTime, money } from '@/lib/format';
import { ExpedienteListRes, ExpedienteReviewRes, type ExpedienteFilter, type ExpedienteRow } from '@/lib/schemas';

const F = COPY.files;

interface Confirm {
  decision: 'accepted' | 'needs_info';
  id: string;
  payer: string;
}

export function Expedientes({ filter, initial, aside }: { filter: ExpedienteFilter; initial: ExpedienteRow[]; aside?: ReactNode }) {
  const { data, stale, refresh } = usePoll(initial, async () => (await api(`/api/console/expedientes?status=${filter}`, ExpedienteListRes)).expedientes, 4000);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const current = data.find((e) => e.source.id === selected) ?? data[0];

  // Se confirma un expediente concreto: el sondeo puede cambiar la lista con el diálogo abierto.
  const ask = (decision: Confirm['decision']) => {
    if (!current) return;
    setError(false);
    setConfirm({ decision, id: current.source.id, payer: current.source.payer_name });
  };

  const review = async ({ decision, id }: Confirm) => {
    setBusy(true);
    setError(false);
    try {
      await api('/api/console/expedientes', ExpedienteReviewRes, { income_source_id: id, decision });
      setConfirm(null);
      setSelected(null);
      await refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  // La columna de contactos se queda en el mismo lugar del árbol aunque la lista se vacíe: conserva su sondeo y su diálogo.
  return (
    <div className={cx('grid items-start gap-5', current && 'lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]')}>
      {current ? (
        <div>
          <ul className="grid gap-2.5">
            {data.map(({ source: s, user_alias }) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setSelected(s.id)}
                  aria-pressed={s.id === current.source.id}
                  className={cx('grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 rounded-card border-2 bg-surface px-[22px] py-[18px] text-left transition-colors', s.id === current.source.id ? 'border-accent' : 'border-surface hover:border-accent-off')}
                >
                  <span className="truncate text-base font-semibold">{s.payer_name}</span>
                  <span className="tnum text-right text-base font-semibold">{s.amount_expected === null ? '—' : money({ value: s.amount_expected, currency: s.currency })}</span>
                  <span className="col-span-2 truncate text-[13px] text-muted">{COPY.income[s.type]} · {user_alias}</span>
                </button>
              </li>
            ))}
          </ul>
          {stale ? <Note tone="warn" role="status" className="mt-2.5">{COPY.inbox.stale}</Note> : null}
        </div>
      ) : (
        <EmptyCard>{F.empty[filter]}</EmptyCard>
      )}

      {current ? (
        <section className="flex min-w-0 flex-col gap-[18px] rounded-card bg-surface p-5 sm:p-7 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <header className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
            <h2 className="min-w-0 flex-1 text-[28px] leading-[34px] font-bold tracking-[-0.04em] break-words">{current.source.payer_name}</h2>
            <Badge tone={filter === 'accepted' ? 'accent' : 'warn'}>{F.filters[filter]}</Badge>
          </header>
          <SourceFacts source={current.source} />
          {current.source.declaration_transcript ? (
            <div className="rounded-tile bg-sunken px-[18px] py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 className="t-card">{F.declaration}</h3>
                <span className="text-[13px] text-muted">{COPY.detail.noteHint}</span>
              </div>
              <p className="mt-1 break-words whitespace-pre-wrap">{current.source.declaration_transcript}</p>
            </div>
          ) : null}
          {current.document ? (
            <DocumentCard key={current.document.id} doc={current.document} label={F.document} />
          ) : (
            <div className="rounded-tile bg-sunken px-[18px] py-4">
              <h3 className="text-[13px] text-muted">{F.document}</h3>
              <p>{F.noDocument}</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <h3 className="text-muted">{F.contacts}</h3>
            {current.contacts.length === 0 ? (
              <Empty>{F.noContacts}</Empty>
            ) : (
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {current.contacts.map((c, i) => (
                  <li key={i} className="flex items-center gap-2 font-semibold">
                    {c.name}
                    <Badge small tone={c.status === 'active' ? 'accent' : 'warn'}>{c.status === 'active' ? F.contactActive : F.contactPending}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {filter === 'pending_review' ? (
            <div className="flex flex-wrap gap-2.5">
              <Button variant="primary" onClick={() => ask('accepted')}>{F.accept}</Button>
              <Button onClick={() => ask('needs_info')}>{F.needsInfo}</Button>
            </div>
          ) : null}
          <p className="text-[13px] leading-[18px] text-muted">
            {F.created}: {dateTime(current.source.created_at)} · {current.user_alias}. {F.humanOnly}
          </p>
        </section>
      ) : null}

      {aside}

      {confirm ? (
        <Dialog title={confirm.decision === 'accepted' ? F.accept : F.needsInfo} onClose={() => setConfirm(null)}>
          <p className="-mb-2 text-base font-semibold break-words">{confirm.payer}</p>
          <p className="text-base leading-6 text-body">{confirm.decision === 'accepted' ? F.confirmAccept : F.confirmNeedsInfo}</p>
          <p role="alert" className={cx('rounded-tile font-medium text-danger', error && 'bg-danger-soft px-4 py-3')}>{error ? F.failed : ''}</p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="primary" disabled={busy} onClick={() => void review(confirm)}>{confirm.decision === 'accepted' ? F.accept : F.needsInfo}</Button>
            <Button onClick={() => setConfirm(null)}>{COPY.decision.cancel}</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
