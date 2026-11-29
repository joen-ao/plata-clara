'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { CaseDecision } from '@plata-clara/core';
import { AuditTrail } from '@/components/audit-trail';
import { DecisionDialog } from '@/components/decision-dialog';
import { DocumentCard } from '@/components/documents';
import { SourceFacts } from '@/components/source-facts';
import { CaseStatusBadge } from '@/components/status';
import { Badge, Button, cx, Empty, Facts, Icon, Panel } from '@/components/ui';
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
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-0">
          <Link href="/casos" prefetch={false} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            {Icon.back}
            {D.back}
          </Link>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-xl font-semibold tracking-tight">
              <span className="tnum">{money(m.amount)}</span> <span className="font-normal text-muted">· {c.user_alias}</span>
            </h1>
            <span role="status" data-testid="case-status"><CaseStatusBadge status={c.status} decision={c.decision} /></span>
          </div>
        </div>
        {closed ? null : (
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setAction('approved')}>{COPY.actions.approved}</Button>
            <Button onClick={() => setAction('more_info')}>{COPY.actions.more_info}</Button>
            <Button onClick={() => setAction('escalated')} disabled={!canEscalate(c.status, c.hold_status)} title={canEscalate(c.status, c.hold_status) ? undefined : COPY.decision.escalateNeedsReview}>{COPY.actions.escalated}</Button>
            <Button variant="danger" onClick={() => setAction('rejected')}>{COPY.actions.rejected}</Button>
          </div>
        )}
      </div>

      {openFailed ? <p role="alert" className="mb-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{D.openFailed}</p> : null}
      {stale ? <p role="status" className="mb-3 text-sm text-warn">{COPY.inbox.stale}</p> : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(250px,290px)_minmax(0,1fr)_minmax(290px,360px)]">
        <div className="grid gap-4">
          <Panel title={D.clock}>
            <p className={cx('tnum text-2xl font-semibold tracking-tight', overEta && 'text-danger')}>{duration(c.elapsed_minutes)}</p>
            <p className="text-muted">
              {D.eta}: {duration(c.eta_minutes)}
            </p>
            <p className="mt-2 text-muted">
              {COPY.holdSeenByUser}: <span className="font-medium text-ink" data-testid="hold-status">{COPY.hold[c.hold_status]}</span>
            </p>
          </Panel>
          <Panel title={D.movement}>
            <Facts
              items={[
                [D.payer, m.counterparty_name],
                [D.country, m.counterparty_country ?? '—'],
                [D.rail, COPY.rail[m.rail]],
                [D.received, dateTime(m.occurred_at)],
              ]}
            />
            <h3 className="mt-3 border-t border-line pt-3 text-xs font-medium text-muted">{D.requested}</h3>
            <ul className="mt-1 grid gap-1">
              {c.required_docs.map((d) => (
                <li key={d.doc_id}>{describeDoc(d)}</li>
              ))}
            </ul>
            {c.missing_item ? (
              <p className="mt-2 rounded bg-warn-soft px-2 py-1.5 text-warn">
                {D.missing}: {describeDoc(c.missing_item)}
              </p>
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

        <div className="grid gap-4">
          <Panel title={D.coherence}>
            {data.discrepancies.length + data.matches.length === 0 ? <Empty>{D.noCoherence}</Empty> : null}
            {data.discrepancies.length > 0 ? (
              <ul className="mb-2 grid gap-2">
                {data.discrepancies.map((d, i) => (
                  <li key={`${d.code}-${i}`} className="rounded-md bg-warn-soft px-3 py-2">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-warn">
                      {Icon.warn}
                      {COPY.field[d.code.toLowerCase()] ?? d.code}
                      {d.user_acknowledged ? <span className="rounded bg-surface px-1.5 py-0.5 text-xs">{D.acknowledged}</span> : null}
                    </p>
                    <p className="mt-0.5 break-words">
                      {D.docValue}: <b className="font-semibold">{compared(d.doc_value)}</b> · {D.movementValue}: <b className="font-semibold">{compared(d.movement_value)}</b>
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
            {data.matches.length > 0 ? (
              <ul className="divide-y divide-line">
                {data.matches.map((x, i) => (
                  <li key={`${x.field}-${i}`} className="flex items-center gap-2 py-1.5">
                    <span className="text-accent">{Icon.check}</span>
                    <span className="text-muted">{COPY.field[x.field.toLowerCase()] ?? x.field}</span>
                    <span className="ml-auto text-right font-medium break-words">{compared(x.doc_value)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>
          <Panel title={D.documents}>
            {data.documents.length === 0 ? <Empty>{D.noDocuments}</Empty> : <div className="grid gap-3">{data.documents.map((d) => <DocumentCard key={d.id} doc={d} />)}</div>}
          </Panel>
          {c.user_note ? (
            <Panel title={D.note} aside={<span className="text-xs text-muted">{D.noteHint}</span>}>
              <p className="break-words whitespace-pre-wrap">{c.user_note}</p>
            </Panel>
          ) : null}
        </div>

        <div className="grid gap-4">
          <Panel title={D.summary} aside={data.ai_summary ? <Badge tone="ai">{D.summaryBadge}</Badge> : null}>
            {data.ai_summary ? (
              <>
                <p className="break-words whitespace-pre-line">{data.ai_summary.summary}</p>
                <ul className="mt-3 grid gap-1.5">
                  {data.ai_summary.checklist.map((x, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Badge tone={x.status === 'ok' ? 'accent' : 'warn'}>{COPY.checklist[x.status]}</Badge>
                      <span className="min-w-0 break-words">{x.item}</span>
                    </li>
                  ))}
                </ul>
                {data.ai_summary.noted_injection ? <p className="mt-3 rounded bg-warn-soft px-2 py-1.5 text-warn">{D.summaryInjection}</p> : null}
              </>
            ) : (
              <Empty>{data.ai_summary_state === 'pending' ? D.summaryPending : D.summaryUnavailable}</Empty>
            )}
          </Panel>
          <Panel title={D.audit} aside={<span className="text-xs text-muted">{D.auditHint}</span>}>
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
