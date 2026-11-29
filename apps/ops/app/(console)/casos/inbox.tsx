'use client';
import Link from 'next/link';
import { CaseStatusBadge } from '@/components/status';
import { Badge, cx, EmptyCard } from '@/components/ui';
import { usePoll } from '@/components/use-poll';
import { api } from '@/lib/api-client';
import { COPY } from '@/lib/copy';
import { duration, money } from '@/lib/format';
import { CaseListRes, type CaseFilter, type CaseRow } from '@/lib/schemas';

const C = COPY.inbox.cols;
export function Inbox({ filter, initial }: { filter: CaseFilter; initial: CaseRow[] }) {
  const { data, stale } = usePoll(initial, async () => (await api(`/api/console/cases?status=${filter}`, CaseListRes)).cases, 2000);
  return (
    <>
      <div className="scroll-box">
        <table className="w-full min-w-[900px] border-separate border-spacing-x-0 border-spacing-y-1.5 text-left">
          <thead>
            <tr className="text-xs tracking-[0.05em] text-muted uppercase">
              {[C.user, C.amount, C.type, C.status, C.elapsed, C.issues, C.priority].map((h) => (
                <th key={h} scope="col" className="px-4 pb-1 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id} className="group relative *:bg-surface *:px-4 *:py-[13px] *:text-base *:leading-7 *:transition-colors *:first:rounded-l-[20px] *:last:rounded-r-[20px] focus-within:*:bg-accent-soft hover:*:bg-accent-soft">
                <td className="font-semibold">
                  <Link href={`/casos/${c.id}`} prefetch={false} className="rounded-sm text-accent underline underline-offset-2 after:absolute after:inset-0 group-hover:text-accent-strong">
                    {c.user_alias}
                  </Link>
                </td>
                <td className="tnum font-bold tracking-[-0.02em] whitespace-nowrap">{money(c.amount)}</td>
                <td>{COPY.income[c.income_type]}</td>
                <td className="whitespace-nowrap"><CaseStatusBadge status={c.status} decision={c.decision} /></td>
                <td className={cx('tnum whitespace-nowrap', c.priority === 1 && c.status !== 'closed' && 'font-semibold text-danger')}>
                  {duration(c.elapsed_minutes)}
                  {c.priority === 1 && c.status !== 'closed' ? <span className="sr-only">. {COPY.inbox.overEta}</span> : null}
                </td>
                <td className="tnum">{c.discrepancy_count > 0 ? <Badge tone="warn">{c.discrepancy_count}</Badge> : c.discrepancy_count}</td>
                <td>{c.priority === 1 ? <Badge tone="danger">{COPY.priority[c.priority]}</Badge> : <span className={cx(c.priority === 3 && 'text-muted')}>{COPY.priority[c.priority]}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.length === 0 ? <EmptyCard>{COPY.inbox.empty[filter]}</EmptyCard> : null}
      <p role="status" className={cx('mt-5 text-[13px]', stale ? 'font-medium text-warn' : 'text-muted')}>
        {stale ? COPY.inbox.stale : COPY.inbox.live}
      </p>
    </>
  );
}
