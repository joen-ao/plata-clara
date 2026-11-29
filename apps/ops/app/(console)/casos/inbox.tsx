'use client';
import Link from 'next/link';
import { CaseStatusBadge } from '@/components/status';
import { cx, Empty } from '@/components/ui';
import { usePoll } from '@/components/use-poll';
import { api } from '@/lib/api-client';
import { COPY } from '@/lib/copy';
import { duration, money } from '@/lib/format';
import { CaseListRes, type CaseFilter, type CaseRow } from '@/lib/schemas';

const C = COPY.inbox.cols;
const PRIORITY_DOT: Record<number, string> = { 1: 'bg-danger', 2: 'bg-line-strong', 3: 'bg-line' };

export function Inbox({ filter, initial }: { filter: CaseFilter; initial: CaseRow[] }) {
  const { data, stale } = usePoll(initial, async () => (await api(`/api/console/cases?status=${filter}`, CaseListRes)).cases, 2000);
  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-sunken text-xs text-muted">
              {[C.priority, C.user, C.type].map((h) => (
                <th key={h} scope="col" className="px-4 py-2 font-medium">{h}</th>
              ))}
              <th scope="col" className="px-4 py-2 text-right font-medium">{C.amount}</th>
              <th scope="col" className="px-4 py-2 font-medium">{C.status}</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">{C.elapsed}</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">{C.issues}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id} className="relative border-b border-line last:border-0 focus-within:bg-sunken hover:bg-sunken">
                <td className="px-4 py-2.5 whitespace-nowrap">
                  <span className={cx('mr-2 inline-block size-2 rounded-full', PRIORITY_DOT[c.priority])} aria-hidden />
                  {COPY.priority[c.priority]}
                </td>
                <td className="px-4 py-2.5 font-medium">
                  <Link href={`/casos/${c.id}`} prefetch={false} className="after:absolute after:inset-0">
                    {c.user_alias}
                  </Link>
                </td>
                <td className="px-4 py-2.5">{COPY.income[c.income_type]}</td>
                <td className="tnum px-4 py-2.5 text-right font-medium whitespace-nowrap">{money(c.amount)}</td>
                <td className="px-4 py-2.5 whitespace-nowrap"><CaseStatusBadge status={c.status} decision={c.decision} /></td>
                <td className={cx('tnum px-4 py-2.5 text-right whitespace-nowrap', c.priority === 1 && c.status !== 'closed' && 'font-medium text-danger')}>
                  {duration(c.elapsed_minutes)}
                  {c.priority === 1 && c.status !== 'closed' ? <span className="sr-only">. {COPY.inbox.overEta}</span> : null}
                </td>
                <td className={cx('tnum px-4 py-2.5 text-right', c.discrepancy_count > 0 ? 'font-medium text-warn' : 'text-muted')}>{c.discrepancy_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.length === 0 ? <div className="px-4 py-8 text-center"><Empty>{COPY.inbox.empty[filter]}</Empty></div> : null}
      </div>
      <p role="status" className={cx('mt-2 text-xs', stale ? 'text-warn' : 'text-muted')}>
        {stale ? COPY.inbox.stale : COPY.inbox.live}
      </p>
    </>
  );
}
