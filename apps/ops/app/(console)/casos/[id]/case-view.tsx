'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { CaseDecision } from '@plata-clara/core';
import { AuditTrail } from '@/components/audit-trail';
import { DecisionDialog } from '@/components/decision-dialog';
import { DocumentCard } from '@/components/documents';
import { SourceFacts } from '@/components/source-facts';
import { CaseStatusBadge } from '@/components/status';
import { Badge, Button, cx, Empty, Facts, Icon, Note, Panel } from '@/components/ui';
import { usePoll } from '@/components/use-poll';
import { api } from '@/lib/api-client';
import { canEscalate } from '@/lib/case-rules';
import { COPY, describeDoc } from '@/lib/copy';
import { compared, dateTime, duration, money } from '@/lib/format';
import { CaseDetailRes, OpenCaseRes } from '@/lib/schemas';

const D = COPY.detail;

export function CaseView({ initial }: { initial: CaseDetailRes }) {
  const id = initial.case.id;
  const { data, stale, refresh } = usePoll(initial, () => api(`/api/console/cases/${id}`, CaseDetailRes), 3000);
  const [action, setAction] = useState<CaseDecision | null>(null);

  const opened = useRef(false);
  const opening = useRef(false);
  const [openFailed, setOpenFailed] = useState(false);

  // Al entrar y cada vez que el sondeo trae un reenvío (`submitted`): con la página ya abierta también pasa a revisión.
  // Si falla se avisa y lo reintenta el siguiente sondeo (`data` es nuevo en cada uno).
  useEffect(() => {
    if (opening.current || (opened.current && data.case.hold_status !== 'submitted')) return;
    opening.current = true;
    api(`/api/console/cases/${id}/open`, OpenCaseRes, {})
      .then((r) => {
        opened.current = true;
        setOpenFailed(false);
        return r.opened ? refresh() : undefined;
      })
      .catch(() => setOpenFailed(true))
      .finally(() => {
        opening.current = false;
      });
  }, [id, data, refresh]);

  const { case: c, movement: m } = data;
  const closed = c.status === 'closed';
  const overEta = !closed && c.elapsed_minutes > c.eta_minutes;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Link href="/casos" prefetch={false} className="inline-flex min-h-6 items-center gap-1 font-medium text-accent hover:text-accent-strong">
            {Icon.back}
            {D.back}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <h1 className="flex flex-wrap items-baseline gap-x-3.5 break-words">
              <span className="t-page tnum">{money(m.amount)}</span> <span className="text-lg text-muted">{c.user_alias}</span>
            </h1>
            <span role="status" data-testid="case-status"><CaseStatusBadge status={c.status} decision={c.decision} /></span>
          </div>
        </div>
        {closed ? null : (
          <div className="grid grid-cols-2 gap-2 max-sm:w-full sm:flex sm:flex-wrap">
            <Button variant="primary" onClick={() => setAction('approved')}>{COPY.actions.approved}</Button>
            <Button onClick={() => setAction('more_info')}>{COPY.actions.more_info}</Button>
            <Button onClick={() => setAction('escalated')} disabled={!canEscalate(c.status, c.hold_status)} title={canEscalate(c.status, c.hold_status) ? undefined : COPY.decision.escalateNeedsReview}>{COPY.actions.escalated}</Button>
            <Button variant="danger" onClick={() => setAction('rejected')}>{COPY.actions.rejected}</Button>
          </div>
        )}
      </div>

      {openFailed ? <Note tone="danger" role="alert" className="mb-4">{D.openFailed}</Note> : null}
      {stale ? <Note tone="warn" role="status" className="mb-4">{COPY.inbox.stale}</Note> : null}

      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] xl:grid-cols-[minmax(0,351fr)_minmax(0,562fr)_minmax(0,391fr)]">
        <div className="grid gap-5">
          <section className="night flex flex-col gap-1.5 rounded-card p-[22px]">
            <h2 className="text-night-soft">{D.clock}</h2>
            <p className="tnum text-[40px] leading-[44px] font-bold tracking-[-0.05em]">{duration(c.elapsed_minutes)}</p>
            {overEta ? <p><Badge tone="warn" small>{COPY.inbox.overEta}</Badge></p> : null}
            <p className="text-night-soft">
              {D.eta}: {duration(c.eta_minutes)} · {COPY.holdSeenByUser}: <span className="font-semibold text-white" data-testid="hold-status">{COPY.hold[c.hold_status]}</span>
            </p>
          </section>
          <Panel title={D.movement}>
            <Facts
              items={[
                [D.payer, m.counterparty_name],
                [D.country, m.counterparty_country ?? '—'],
                [D.rail, COPY.rail[m.rail]],
                [D.received, dateTime(m.occurred_at)],
              ]}
            />
            <div className="rounded-tile bg-sunken px-4 py-3.5">
              <h3 className="text-[13px] text-muted">{D.requested}</h3>
              <ul className="grid gap-1">
                {c.required_docs.map((d) => (
                  <li key={d.doc_id}>{describeDoc(d)}</li>
                ))}
              </ul>
            </div>
            {c.missing_item ? (
              <Note tone="warn" icon={false}>
                {D.missing}: {describeDoc(c.missing_item)}
              </Note>
            ) : null}
          </Panel>
          <Panel
            title={D.file}
            aside={
              data.income_source ? (
                <Badge tone={data.income_source.status === 'accepted' ? 'accent' : 'warn'}>{COPY.files.filters[data.income_source.status]}</Badge>
              ) : null
            }
          >
            {data.income_source ? <SourceFacts source={data.income_source} /> : <Empty>{D.noFile}</Empty>}
          </Panel>
        </div>

        <div className="grid gap-5">
          <Panel title={D.coherence}>
            {data.discrepancies.length + data.matches.length === 0 ? <Empty>{D.noCoherence}</Empty> : null}
            {data.discrepancies.length > 0 ? (
              <ul className="grid gap-2.5">
                {data.discrepancies.map((d, i) => (
                  <li key={`${d.code}-${i}`} className="rounded-tile bg-warn-soft p-4 text-warn">
                    {d.user_acknowledged ? <Badge small className="mb-2.5 bg-white text-warn">{D.acknowledged}</Badge> : null}
                    <p className="flex items-center gap-2 font-semibold">
                      {Icon.warn}
                      {COPY.field[d.code.toLowerCase()] ?? d.code}
                    </p>
                    <dl className="mt-1.5 grid grid-cols-2 gap-x-4">
                      {([[D.docValue, d.doc_value], [D.movementValue, d.movement_value]] as const).map(([k, v]) => (
                        <div key={k} className="min-w-0">
                          <dt className="text-[13px]">{k}</dt>
                          <dd className="tnum text-[20px] leading-7 font-bold tracking-[-0.03em] break-words text-ink">{compared(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>
            ) : null}
            {data.matches.length > 0 ? (
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {data.matches.map((x, i) => (
                  <li key={`${x.field}-${i}`} className="min-w-0 rounded-tile bg-accent-soft px-4 py-3.5 text-accent-strong">
                    <p className="text-[13px]">{COPY.field[x.field.toLowerCase()] ?? x.field}</p>
                    <p className="flex items-center gap-2 text-lg leading-7 font-bold tracking-[-0.03em]">
                      <span className="tnum min-w-0 break-words">{compared(x.doc_value)}</span>
                      {Icon.check}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>
          {data.documents.length === 0 ? (
            <Panel title={D.documents}><Empty>{D.noDocuments}</Empty></Panel>
          ) : (
            <section className="grid gap-5">
              <h2 className="sr-only">{D.documents}</h2>
              {data.documents.map((d) => <DocumentCard key={d.id} doc={d} />)}
            </section>
          )}
          {c.user_note ? (
            <Panel title={D.note} aside={<span className="text-[13px] text-muted">{D.noteHint}</span>}>
              <p className="rounded-tile bg-sunken px-4 py-3.5 break-words whitespace-pre-wrap">{c.user_note}</p>
            </Panel>
          ) : null}
        </div>

        <div className="grid items-start gap-5 md:col-span-2 md:grid-cols-2 xl:col-span-1 xl:grid-cols-1">
          <Panel
            title={D.summary}
            eyebrow={data.ai_summary ? <span className="rounded-full bg-accent-soft px-3 py-1.5 text-[11px] leading-[14px] font-semibold tracking-[0.07em] text-accent-strong uppercase">{D.summaryBadge}</span> : null}
          >
            {data.ai_summary ? (
              <>
                <p className="leading-[22px] break-words whitespace-pre-line">{data.ai_summary.summary}</p>
                <ul className="grid gap-2.5">
                  {data.ai_summary.checklist.map((x, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <Badge tone={x.status === 'ok' ? 'accent' : 'warn'} small>{COPY.checklist[x.status]}</Badge>
                      <span className="mt-px min-w-0 break-words">{x.item}</span>
                    </li>
                  ))}
                </ul>
                {data.ai_summary.noted_injection ? <Note tone="warn">{D.summaryInjection}</Note> : null}
              </>
            ) : data.ai_summary_state === 'pending' ? (
              <>
                <Empty>{D.summaryPending}</Empty>
                <div aria-hidden className="grid animate-pulse gap-2.5">
                  {['w-full', 'w-11/12', 'w-2/3'].map((w) => <span key={w} className={cx('h-3 rounded-full bg-accent-soft', w)} />)}
                </div>
              </>
            ) : (
              <p className="rounded-tile bg-sunken px-4 py-3.5 text-body">{D.summaryUnavailable}</p>
            )}
          </Panel>
          <Panel title={D.audit} aside={<span className="text-[13px] text-muted">{D.auditHint}</span>}>
            <AuditTrail events={data.events} />
          </Panel>
        </div>
      </div>

      {action ? (
        <DecisionDialog
          caseId={id}
          action={action}
          amount={m.amount}
          userAlias={c.user_alias}
          docOptions={data.doc_options}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null);
            void refresh();
          }}
        />
      ) : null}
    </>
  );
}
