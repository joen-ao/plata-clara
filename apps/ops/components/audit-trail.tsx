import { COPY } from '@/lib/copy';
import { dateTime } from '@/lib/format';
import type { CaseEvent } from '@/lib/schemas';
import { Empty } from './ui';

const D = COPY.detail;

function detail(e: CaseEvent): string {
  const bits: string[] = [];
  const outcome = e.payload['decision'] ?? e.payload['action'];
  if (typeof outcome === 'string') {
    const labels = (e.event_type === 'decision' ? COPY.outcome : COPY.actions) as Record<string, string>;
    bits.push(labels[outcome] ?? outcome);
  }
  const docs = e.payload['documents'];
  if (typeof docs === 'number') bits.push(`${docs} ${docs === 1 ? 'documento' : 'documentos'}`);
  if (e.model) bits.push(e.model);
  if (e.latency_ms !== null) bits.push(`${e.latency_ms} ms`);
  if (e.input_tokens !== null || e.output_tokens !== null) bits.push(`${e.input_tokens ?? 0} → ${e.output_tokens ?? 0} tokens`);
  if (e.cache_hit) bits.push(D.cached);
  return bits.join(' · ');
}

export function AuditTrail({ events }: { events: CaseEvent[] }) {
  if (events.length === 0) return <Empty>{D.noEvents}</Empty>;
  return (
    <ol className="grid gap-2.5">
      {events.map((e) => {
        const extra = detail(e);
        return (
          <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
            <p className="min-w-0">
              <span className={e.actor_type === 'ai' ? 'font-medium text-ai' : 'font-medium'}>{COPY.actor[e.actor_type]}</span>{' '}
              <span className="text-muted">· {COPY.event[e.event_type] ?? COPY.eventOther}</span>
            </p>
            <time dateTime={e.created_at} className="tnum text-xs leading-5 whitespace-nowrap text-muted">{dateTime(e.created_at)}</time>
            {extra ? <p className="tnum col-span-2 text-xs break-words text-muted">{extra}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}
