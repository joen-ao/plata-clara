'use client';
import { useEffect, useId, useState } from 'react';
import type { CaseDecision, DocRequirement, Money } from '@plata-clara/core';
import { api, ApiError } from '@/lib/api-client';
import { COPY, describeDoc } from '@/lib/copy';
import { money } from '@/lib/format';
import { ApprovalCodeRes, DecisionRes } from '@/lib/schemas';
import { Dialog } from './dialog';
import { Button } from './ui';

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

  return (
    <Dialog title={D.title[p.action]} onClose={p.onClose} wide>
      <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_230px]">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) void submit();
          }}
        >
          <p className="text-muted">
            <span className="tnum font-medium text-ink">{money(p.amount)}</span> · {p.userAlias}. {D.body[p.action]}
          </p>
          {p.action === 'more_info' ? (
            <fieldset className="grid gap-1.5">
              <legend className="mb-1 text-sm font-medium">{D.whichDoc}</legend>
              {p.docOptions.map((o, i) => (
                <label key={o.doc_id} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 has-checked:border-accent has-checked:bg-accent-soft">
                  <input type="radio" name={`${ids}-doc`} checked={i === docIndex} onChange={() => setDocIndex(i)} className="accent-accent" />
                  {describeDoc(o)}
                </label>
              ))}
            </fieldset>
          ) : null}
          <div>
            <label htmlFor={`${ids}-code`} className="text-sm font-medium">{D.code}</label>
            <input
              id={`${ids}-code`}
              value={code}
              onChange={(e) => typeCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-describedby={`${ids}-hint ${ids}-msg`}
              aria-invalid={message !== null}
              autoFocus
              className="tnum mt-1.5 h-12 w-full rounded-md border border-line-strong bg-surface px-3 font-mono text-2xl tracking-[0.4em]"
            />
            <p id={`${ids}-hint`} className="mt-1 text-xs text-muted">{D.codeHint}</p>
            <p id={`${ids}-msg`} role="alert" className="mt-1 min-h-5 text-sm font-medium text-danger">{message ?? ''}</p>
          </div>
          <div className="mt-auto flex flex-wrap gap-2">
            <Button type="submit" variant={p.action === 'rejected' ? 'dangerSolid' : 'primary'} disabled={!ready}>
              {busy ? D.validating : D.confirm[p.action]}
            </Button>
            <Button onClick={p.onClose}>{D.cancel}</Button>
          </div>
        </form>

        <aside aria-label={COPY.device.title} className="flex flex-col rounded-2xl border border-line-strong/60 bg-sunken p-4">
          <p className="text-xs font-medium">{COPY.device.title}</p>
          <div className="my-4 grid min-h-20 flex-1 place-content-center justify-items-center gap-1 text-center">
            {issuing ? (
              <p className="text-muted">{D.issuing}</p>
            ) : issued && !expired ? (
              issued.code ? (
                <>
                  <button
                    type="button"
                    onClick={() => typeCode(issued.code ?? '')}
                    aria-label={COPY.device.fill}
                    title={COPY.device.fill}
                    data-testid="device-code"
                    className="tnum rounded-md border border-line bg-surface px-3 py-2 font-mono text-2xl font-semibold tracking-[0.18em] hover:border-accent"
                  >
                    {issued.code}
                  </button>
                  <p className="text-xs text-muted">{COPY.device.fill}</p>
                </>
              ) : (
                <p className="text-muted">{COPY.device.noChannel}</p>
              )
            ) : (
              <p className="text-muted">{COPY.device.empty}</p>
            )}
            {issued && !expired && !issuing ? <p className="tnum mt-1 text-xs text-muted">{D.expiresIn} {left} s</p> : null}
          </div>
          <Button onClick={() => void issue()} disabled={issuing || blocked || busy} className="w-full">{D.newCode}</Button>
          <p className="mt-3 text-xs text-muted">{COPY.device.hint}</p>
        </aside>
      </div>
    </Dialog>
  );
}
