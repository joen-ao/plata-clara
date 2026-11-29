'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { Dialog } from '@/components/dialog';
import { Button, cx } from '@/components/ui';
import { api } from '@/lib/api-client';
import { COPY } from '@/lib/copy';
import { DemoEventRes, RosRes, RosStateRes } from '@/lib/schemas';

const T = COPY.demo;
const RESET_EVENT = 'pc:demo-reset';

export function RosSwitch({ caseId, alias }: { caseId: string; alias: string }) {
  const id = useId();
  const [filed, setFiled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      void api(`/api/console/demo/ros?case_id=${caseId}`, RosStateRes).then(
        (r) => alive && setFiled(r.filed),
        () => alive && setError(true),
      );
    load();
    window.addEventListener(RESET_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(RESET_EVENT, load);
    };
  }, [caseId]);

  const toggle = async () => {
    setBusy(true);
    setError(false);
    try {
      await api('/api/console/demo/ros', RosRes, { case_id: caseId, filed: !filed });
      setFiled(!filed);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-4">
        <button
          type="button"
          role="switch"
          aria-checked={filed === true}
          aria-labelledby={`${id}-l`}
          disabled={filed === null || busy}
          onClick={() => void toggle()}
          className={cx('relative h-11 w-19 shrink-0 rounded-full border-2 transition-colors disabled:opacity-60', filed ? 'border-mint bg-mint' : 'border-night-soft bg-night')}
        >
          <span className={cx('absolute top-[3px] left-[3px] size-[34px] rounded-full transition-transform', filed ? 'translate-x-8 bg-night' : 'bg-night-soft')} />
        </button>
        <div className="min-w-0">
          <p id={`${id}-l`} className="t-page">{T.ros}</p>
          <p className="text-night-soft">{alias} · {filed === null ? '…' : filed ? T.rosOn : T.rosOff}</p>
        </div>
      </div>
      <p className="text-[15px] leading-[22px] text-night-soft">{T.rosHint}</p>
      <p role="alert" className={error ? 'rounded-tile bg-danger-soft px-4 py-3 font-medium text-danger' : 'sr-only'}>{error ? T.failed : ''}</p>
    </>
  );
}

export function ResetButton() {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const run = async () => {
    setConfirm(false);
    setState('busy');
    try {
      await api('/api/demo/events', DemoEventRes, { type: 'reset' });
      setState('done');
      window.dispatchEvent(new Event(RESET_EVENT));
      router.refresh();
    } catch {
      setState('failed');
    }
  };
  return (
    <>
      <p className="text-body">{T.resetHint}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => setConfirm(true)} disabled={state === 'busy'}>{state === 'busy' ? T.resetting : T.reset}</Button>
        <p role="status" className={cx('font-medium', state === 'failed' ? 'text-danger' : 'text-accent')}>{state === 'done' ? T.resetDone : state === 'failed' ? T.failed : ''}</p>
      </div>
      {confirm ? (
        <Dialog title={T.reset} onClose={() => setConfirm(false)}>
          <p className="text-base leading-6 text-body">{T.resetConfirm}</p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="primary" onClick={() => void run()}>{T.reset}</Button>
            <Button onClick={() => setConfirm(false)}>{COPY.decision.cancel}</Button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}

type DemoEvent = { type: 'incoming_payment'; scenario: 'carla_unexpected' } | { type: 'hold'; scenario: 'brightline_nov' } | { type: 'fake_sms'; scenario: keyof typeof T.eventSms };

export function EventButtons() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const fire = async (event: DemoEvent) => {
    setState('busy');
    try {
      await api('/api/demo/events', DemoEventRes, event);
      setState('done');
      router.refresh();
    } catch {
      setState('failed');
    }
  };
  const list: [string, DemoEvent][] = [
    [T.eventCarla, { type: 'incoming_payment', scenario: 'carla_unexpected' }],
    [T.eventHold, { type: 'hold', scenario: 'brightline_nov' }],
    ...Object.entries(T.eventSms).map(([k, label]): [string, DemoEvent] => [label, { type: 'fake_sms', scenario: k as keyof typeof T.eventSms }]),
  ];
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {list.map(([label, event]) => (
          <Button key={label} className="h-auto min-h-11 py-2 whitespace-normal" disabled={state === 'busy'} onClick={() => void fire(event)}>{label}</Button>
        ))}
      </div>
      <p role="status" className={cx('font-medium', (state === 'done' || state === 'failed') && 'mt-3', state === 'failed' ? 'text-danger' : 'text-accent')}>{state === 'done' ? T.eventDone : state === 'failed' ? T.failed : ''}</p>
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <Button variant="white" onClick={() => void navigator.clipboard.writeText(text).then(() => setDone(true), () => setDone(false))}>{done ? T.copied : T.copy}</Button>;
}
