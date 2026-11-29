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
    <div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={filed === true}
          aria-labelledby={`${id}-l`}
          disabled={filed === null || busy}
          onClick={() => void toggle()}
          className={cx('relative h-7 w-12 rounded-full border transition-colors disabled:opacity-50', filed ? 'border-accent bg-accent' : 'border-line-strong bg-line')}
        >
          <span className={cx('absolute top-0.5 left-0.5 size-5.5 rounded-full bg-white shadow transition-transform', filed && 'translate-x-5')} />
        </button>
        <span id={`${id}-l`} className="font-medium">{T.ros}</span>
        <span className="text-muted">{alias} · {filed === null ? '…' : filed ? T.rosOn : T.rosOff}</span>
      </div>
      <p className="mt-2 max-w-prose text-muted">{T.rosHint}</p>
      <p role="alert" className="min-h-5 text-sm text-danger">{error ? T.failed : ''}</p>
    </div>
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
      <p className="text-muted">{T.resetHint}</p>
      <div className="mt-3 flex items-center gap-3">
        <Button onClick={() => setConfirm(true)} disabled={state === 'busy'}>{state === 'busy' ? T.resetting : T.reset}</Button>
        <p role="status" className={state === 'failed' ? 'text-danger' : 'text-accent'}>{state === 'done' ? T.resetDone : state === 'failed' ? T.failed : ''}</p>
      </div>
      {confirm ? (
        <Dialog title={T.reset} onClose={() => setConfirm(false)}>
          <p className="text-muted">{T.resetConfirm}</p>
          <div className="mt-4 flex gap-2">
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
          <Button key={label} disabled={state === 'busy'} onClick={() => void fire(event)}>{label}</Button>
        ))}
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm text-muted">{state === 'done' ? T.eventDone : state === 'failed' ? T.failed : ''}</p>
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <Button onClick={() => void navigator.clipboard.writeText(text).then(() => setDone(true), () => setDone(false))}>{done ? T.copied : T.copy}</Button>;
}
