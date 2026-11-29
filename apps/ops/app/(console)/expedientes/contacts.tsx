'use client';
import { useState } from 'react';
import { Dialog } from '@/components/dialog';
import { Button, cx, Panel } from '@/components/ui';
import { usePoll } from '@/components/use-poll';
import { api } from '@/lib/api-client';
import { COPY } from '@/lib/copy';
import { dateTime } from '@/lib/format';
import { ContactListRes, ContactReviewRes, type ContactRow } from '@/lib/schemas';

const F = COPY.files;

/** Contactos que no se revisan con ninguna fuente pendiente. Los acepta una persona, uno por uno. */
export function PendingContacts({ initial }: { initial: ContactRow[] }) {
  const { data, stale, refresh } = usePoll(initial, async () => (await api('/api/console/contacts', ContactListRes)).contacts, 4000);
  const [confirm, setConfirm] = useState<ContactRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const accept = async (c: ContactRow) => {
    setBusy(true);
    setError(false);
    try {
      await api('/api/console/contacts', ContactReviewRes, { trusted_contact_id: c.id, decision: 'active' });
      setConfirm(null);
      await refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  if (data.length === 0) return null;
  return (
    <div>
      <Panel title={F.pendingContacts}>
        <p className="-mt-2 text-[13px] leading-[18px] text-muted">{F.pendingContactsHint}</p>
        <ul className="grid gap-4">
          {data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="min-w-0 flex-1 basis-44">
                <p className="font-bold break-words">{c.name}</p>
                <p className="text-[13px] leading-[18px] text-muted">
                  {[c.user_alias, c.country, F.contactOrigin[c.origin], c.source_payer ? `${F.contactSource}: ${c.source_payer}` : F.contactNoSource, dateTime(c.created_at)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <Button
                aria-label={`${F.acceptContact}: ${c.name}`}
                onClick={() => {
                  setError(false);
                  setConfirm(c);
                }}
              >
                {F.acceptContact}
              </Button>
            </li>
          ))}
        </ul>
        {stale ? <p role="status" className="text-[13px] font-medium text-warn">{COPY.inbox.stale}</p> : null}
      </Panel>
      {confirm ? (
        <Dialog title={F.acceptContact} onClose={() => setConfirm(null)}>
          <p className="-mb-2 text-base font-semibold break-words">{confirm.name}</p>
          <p className="text-base leading-6 text-body">{F.confirmContact}</p>
          <p role="alert" className={cx('rounded-tile font-medium text-danger', error && 'bg-danger-soft px-4 py-3')}>{error ? F.failed : ''}</p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="primary" disabled={busy} onClick={() => void accept(confirm)}>{F.acceptContact}</Button>
            <Button onClick={() => setConfirm(null)}>{COPY.decision.cancel}</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
