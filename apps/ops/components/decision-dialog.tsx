'use client';
import { useEffect, useId, useState } from 'react';
import type { CaseDecision, DocRequirement, Money } from '@plata-clara/core';
import { api, ApiError } from '@/lib/api-client';
import { COPY, describeDoc } from '@/lib/copy';
import { money } from '@/lib/format';
import { ApprovalCodeRes, DecisionRes } from '@/lib/schemas';
import { Dialog } from './dialog';
import { Button, cx } from './ui';

const D = COPY.decision;
const MAX_ATTEMPTS = 5;
const BLOCK_S = 60;
const CODE_S = 120;

interface Issued {
  until: number;
  code: string | null;
}

/** Segundos restantes hasta `until`, con un tic por segundo. */
function useCountdown(until: number | null, max: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until === null) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [until]);
  return until === null ? 0 : Math.min(max, Math.max(0, Math.ceil((until - now) / 1000)));
}

export function DecisionDialog(p: {
  caseId: string;
  action: CaseDecision;
  amount: Money;
  userAlias: string;
  docOptions: DocRequirement[];
  onClose: () => void;
  onDone: () => void;
}) {
  const ids = useId();
  const [docIndex, setDocIndex] = useState(0);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [code, setCode] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = useCountdown(issued?.until ?? null, CODE_S);
  const blockedFor = useCountdown(blockedUntil, BLOCK_S);

  const typeCode = (v: string) => {
    setCode(v.replace(/\D/g, '').slice(0, 6));
    setError(null);
  };

  const fail = (e: unknown) => {
    const status = e instanceof ApiError ? e.status : 0;
    const apiCode = e instanceof ApiError ? e.code : '';
    if (apiCode === 'APPROVAL_REQUIRED') {
      const n = attempts + 1;
      setAttempts(n);
      setCode('');
      if (n >= MAX_ATTEMPTS) {
        setBlockedUntil(Date.now() + BLOCK_S * 1000);
        setAttempts(0);
      }
      setError(D.invalid);
    } else if (status === 403) {
      setBlockedUntil(Date.now() + BLOCK_S * 1000);
      setError(null);
    } else setError(status === 409 ? D.stateChanged : D.failed);
  };

  const issue = async () => {
    setIssuing(true);
    setError(null);
    setCode('');
    try {
      const r = await api(`/api/console/cases/${p.caseId}/approval-code`, ApprovalCodeRes, { action: p.action });
      // Los intentos siguen contando: pedir otro código no los reinicia (tampoco en la base).
      setIssued({ until: Date.now() + r.expires_in_s * 1000, code: r.demo_code ?? null });
    } catch (e) {
      fail(e);
    } finally {
      setIssuing(false);
    }
  };

  // Pide el código una sola vez al abrir. El setTimeout evita emitir dos con StrictMode.
  useEffect(() => {
    const t = setTimeout(() => void issue(), 0);
    return () => clearTimeout(t);
  }, []);

  const expired = issued !== null && left === 0;
  const blocked = blockedFor > 0;
  const doc = p.docOptions[docIndex];
  const ready = /^\d{6}$/.test(code) && issued !== null && !expired && !blocked && !busy && (p.action !== 'more_info' || doc !== undefined);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/console/cases/${p.caseId}/decision`, DecisionRes, {
        decision: p.action,
        approval_code: code,
        ...(p.action === 'more_info' ? { requested_doc: doc } : {}),
      });
      p.onDone();
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  };

  const message = blocked ? `${D.blocked} ${blockedFor} s.` : expired ? D.expired : error;

  const device = (
    <aside aria-label={COPY.device.title} className="night flex flex-col items-center rounded-card px-5 py-7 text-center">
      <p className="text-night-soft">{COPY.device.title}</p>
      <div className="grid min-h-40 flex-1 place-content-center justify-items-center gap-3 py-4">
        {issuing ? (
          <p className="text-night-soft">{D.issuing}</p>
        ) : issued && !expired ? (
          issued.code ? (
            <>
              <button
                type="button"
                onClick={() => typeCode(issued.code ?? '')}
                aria-label={COPY.device.fill}
                title={COPY.device.fill}
                data-testid="device-code"
                className="tnum rounded-card border-2 border-mint px-5 py-5 text-[40px] leading-[44px] font-bold tracking-[0.06em] text-mint transition-colors hover:bg-mint/15"
              >
                {issued.code}
              </button>
              <p className="font-semibold">{COPY.device.fill}</p>
            </>
          ) : (
            <p className="text-night-soft">{COPY.device.noChannel}</p>
          )
        ) : (
          <p className="text-lg font-semibold">{COPY.device.empty}</p>
        )}
        {issued && !expired && !issuing ? <p className="tnum text-night-soft">{D.expiresIn} {left} s</p> : null}
      </div>
      <Button variant="white" onClick={() => void issue()} disabled={issuing || blocked || busy}>{D.newCode}</Button>
      <p className="mt-4 text-[13px] leading-[18px] text-night-soft">{COPY.device.hint}</p>
    </aside>
  );

  return (
    <Dialog title={D.title[p.action]} onClose={p.onClose} aside={device}>
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) void submit();
        }}
      >
        <p className="text-base leading-6">
          <span className="tnum font-bold">{money(p.amount)}</span> · {p.userAlias}. {D.body[p.action]}
        </p>
        {p.action === 'more_info' ? (
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-semibold">{D.whichDoc}</legend>
            {p.docOptions.map((o, i) => (
              <label key={o.doc_id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-tile border-[1.5px] border-line px-4 py-2.5 transition-colors hover:border-accent has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
                <input type="radio" name={`${ids}-doc`} checked={i === docIndex} onChange={() => setDocIndex(i)} className="size-[18px] shrink-0 accent-accent outline-none" />
                {describeDoc(o)}
              </label>
            ))}
          </fieldset>
        ) : null}
        <div>
          <label htmlFor={`${ids}-code`} className="font-semibold">{D.code}</label>
          <input
            id={`${ids}-code`}
            value={code}
            onChange={(e) => typeCode(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-describedby={`${ids}-hint ${ids}-msg`}
            aria-invalid={message !== null}
            autoFocus
            className="field tnum mt-2 h-[72px] w-full text-[34px] font-bold tracking-[0.18em]"
          />
          <p id={`${ids}-hint`} className="mt-2 text-[13px] text-muted">{D.codeHint}</p>
          <p id={`${ids}-msg`} role="alert" className={cx('mt-2 min-h-11 rounded-tile px-4 py-3 font-medium text-danger', message !== null && 'bg-danger-soft')}>{message ?? ''}</p>
        </div>
        <div className="mt-auto flex flex-wrap gap-2.5">
          <Button type="submit" variant={p.action === 'rejected' ? 'dangerSolid' : 'primary'} disabled={!ready} className="h-14 flex-1 text-base!">
            {busy ? D.validating : D.confirm[p.action]}
          </Button>
          <Button onClick={p.onClose} className="h-14 text-base!">{D.cancel}</Button>
        </div>
      </form>
    </Dialog>
  );
}
