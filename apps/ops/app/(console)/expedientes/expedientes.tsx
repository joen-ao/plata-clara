'use client';
import { useState } from 'react';
import { Dialog } from '@/components/dialog';
import { DocumentCard } from '@/components/documents';
import { SourceFacts } from '@/components/source-facts';
import { Badge, Button, cx, Empty, Panel } from '@/components/ui';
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

export function Expedientes({ filter, initial }: { filter: ExpedienteFilter; initial: ExpedienteRow[] }) {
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

  if (!current) {
    return (
      <div className="rounded-lg border border-line bg-surface px-4 py-8 text-center">
        <Empty>{F.empty[filter]}</Empty>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(280px,380px)_minmax(0,1fr)]">
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <ul>
          {data.map(({ source: s, user_alias }) => (
            <li key={s.id} className="border-b border-line last:border-0">
              <button
                type="button"
                onClick={() => setSelected(s.id)}
                aria-pressed={s.id === current.source.id}
                className={cx('grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-4 py-2.5 text-left', s.id === current.source.id ? 'bg-accent-soft' : 'hover:bg-sunken')}
              >
                <span className="truncate font-medium">{s.payer_name}</span>
                <span className="tnum text-right">{s.amount_expected === null ? '—' : money({ value: s.amount_expected, currency: s.currency })}</span>
                <span className="truncate text-sm text-muted">{user_alias}</span>
                <span className="text-right text-sm text-muted">{COPY.income[s.type]}</span>
              </button>
            </li>
          ))}
        </ul>
        {stale ? <p role="status" className="border-t border-line px-4 py-1.5 text-xs text-warn">{COPY.inbox.stale}</p> : null}
      </div>

      <div className="grid gap-4">
        <Panel
          title={current.source.payer_name}
          aside={
            filter === 'pending_review' ? (
              <div className="flex gap-2">
                <Button variant="primary" onClick={() => ask('accepted')}>{F.accept}</Button>
                <Button onClick={() => ask('needs_info')}>{F.needsInfo}</Button>
              </div>
            ) : (
              <Badge tone={filter === 'accepted' ? 'accent' : 'warn'}>{F.filters[filter]}</Badge>
            )
          }
        >
          <div className="max-w-xl"><SourceFacts source={current.source} /></div>
          <p className="mt-3 border-t border-line pt-2 text-xs text-muted">
            {F.created}: {dateTime(current.source.created_at)} · {current.user_alias}. {F.humanOnly}
          </p>
        </Panel>
        {current.source.declaration_transcript ? (
          <Panel title={F.declaration} aside={<span className="text-xs text-muted">{COPY.detail.noteHint}</span>}>
            <p className="break-words whitespace-pre-wrap">{current.source.declaration_transcript}</p>
          </Panel>
        ) : null}
        <Panel title={F.document}>{current.document ? <DocumentCard doc={current.document} /> : <Empty>{F.noDocument}</Empty>}</Panel>
        <Panel title={F.contacts}>
          {current.contacts.length === 0 ? (
            <Empty>{F.noContacts}</Empty>
          ) : (
            <ul className="grid gap-1.5">
              {current.contacts.map((c, i) => (
                <li key={i} className="flex items-center gap-2">
                  {c.name}
                  <Badge tone={c.status === 'active' ? 'accent' : 'warn'}>{c.status === 'active' ? F.contactActive : F.contactPending}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {confirm ? (
        <Dialog title={confirm.decision === 'accepted' ? F.accept : F.needsInfo} onClose={() => setConfirm(null)}>
          <p className="font-medium">{confirm.payer}</p>
          <p className="text-muted">{confirm.decision === 'accepted' ? F.confirmAccept : F.confirmNeedsInfo}</p>
          <p role="alert" className="mt-2 min-h-5 text-sm text-danger">{error ? F.failed : ''}</p>
          <div className="mt-2 flex gap-2">
            <Button variant="primary" disabled={busy} onClick={() => void review(confirm)}>{confirm.decision === 'accepted' ? F.accept : F.needsInfo}</Button>
            <Button onClick={() => setConfirm(null)}>{COPY.decision.cancel}</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
