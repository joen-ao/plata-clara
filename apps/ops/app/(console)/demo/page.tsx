import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Empty, Facts, Panel } from '@/components/ui';
import { COPY } from '@/lib/copy';
import { requireAnalystPage } from '@/lib/server/auth';
import { findTwinCase } from '@/lib/server/cases';
import { aiStats } from '@/lib/server/console-db';
import { isDemo } from '@/lib/server/demo';
import { smsInbox } from '@/lib/server/demo-events';
import { CopyButton, EventButtons, ResetButton, RosSwitch } from './controls';

export const metadata: Metadata = { title: COPY.demo.title };

export default async function DemoPage() {
  if (!isDemo()) notFound();
  const { db } = await requireAnalystPage();
  const [twin, ai, sms] = await Promise.all([findTwinCase(db), aiStats(), smsInbox()]);
  const T = COPY.demo;
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold tracking-tight">{T.title}</h1>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Panel title={T.twin} aside={twin ? <Link href={`/casos/${twin.id}`} prefetch={false} className="text-sm font-medium text-accent underline underline-offset-4">{T.openCase}</Link> : null}>
          {twin ? <RosSwitch key={twin.id} caseId={twin.id} alias={twin.alias} /> : <Empty>{T.noTwin}</Empty>}
        </Panel>
        <Panel title={T.reset}>
          <ResetButton />
        </Panel>
        <Panel title={T.events}>
          <EventButtons />
        </Panel>
        <Panel title={T.sms}>
          {sms.length === 0 ? <Empty>{T.smsHint}</Empty> : (
            <ul className="space-y-3">
              {sms.map((m) => (
                <li key={m.at + m.text} className="flex items-start justify-between gap-3 rounded-lg border border-line p-3">
                  <div>
                    <p className="text-sm text-muted">{m.kind === 'fake' ? T.smsFake : T.smsReal}</p>
                    <p className="mt-1 break-words">{m.text}</p>
                  </div>
                  <CopyButton text={m.text} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={T.ai}>
          <Facts
            items={[
              [T.aiCalls, ai.ai_calls],
              [T.cacheHits, ai.cache_hits],
              [T.cacheMisses, ai.cache_misses],
              [T.adapter, ai.adapter],
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
