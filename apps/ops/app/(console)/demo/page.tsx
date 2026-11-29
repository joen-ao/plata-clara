import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cx, Panel } from '@/components/ui';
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
      <h1 className="t-page mb-5">{T.title}</h1>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel night title={T.twin} aside={twin ? <Link href={`/casos/${twin.id}`} prefetch={false} className="rounded-sm text-base font-semibold underline underline-offset-2">{T.openCase}</Link> : null}>
          {twin ? <RosSwitch key={twin.id} caseId={twin.id} alias={twin.alias} /> : <p className="text-night-soft">{T.noTwin}</p>}
        </Panel>
        <Panel title={T.reset}>
          <ResetButton />
        </Panel>
        <Panel title={T.events}>
          <EventButtons />
        </Panel>
        <Panel title={T.sms}>
          {sms.length === 0 ? <p className="rounded-tile bg-sunken px-[18px] py-4 text-body">{T.smsHint}</p> : (
            <ul className="grid gap-3.5">
              {sms.map((m) => (
                <li key={m.at + m.text} className={cx('flex flex-wrap items-center gap-3 rounded-tile px-[18px] py-4', m.kind === 'fake' ? 'bg-danger-soft' : 'bg-accent-soft')}>
                  <div className="min-w-0 flex-1 basis-[220px]">
                    <p className={cx('font-bold', m.kind === 'fake' ? 'text-danger' : 'text-accent-strong')}>{m.kind === 'fake' ? T.smsFake : T.smsReal}</p>
                    <p className="break-words">{m.text}</p>
                  </div>
                  <CopyButton text={m.text} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={T.ai} className="lg:col-span-2">
          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {([[T.aiCalls, ai.ai_calls], [T.cacheHits, ai.cache_hits], [T.cacheMisses, ai.cache_misses], [T.adapter, ai.adapter]] as const).map(([k, v]) => (
              <div key={k} className="min-w-0 rounded-tile bg-sunken px-4 py-3.5">
                <dt className="text-[13px] text-muted">{k}</dt>
                <dd className="tnum text-lg leading-7 font-bold tracking-[-0.03em] break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </>
  );
}
