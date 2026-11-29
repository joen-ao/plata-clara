'use client';
import { useState } from 'react';
import { Dialog } from '@/components/dialog';
import { Button, Panel } from '@/components/ui';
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
    <div className="mt-4">
      <Panel title={F.pendingContacts} aside={<span className="text-xs text-muted">{F.pendingContactsHint}</span>}>
        <ul className="divide-y divide-line">
          {data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="min-w-0 break-words font-medium">{c.name}</span>
              <span className="text-sm text-muted">
                {[c.user_alias, c.country, F.contactOrigin[c.origin], c.source_payer ? `${F.contactSource}: ${c.source_payer}` : F.contactNoSource, dateTime(c.created_at)]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <Button
                className="ml-auto"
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
        {stale ? <p role="status" className="pt-2 text-xs text-warn">{COPY.inbox.stale}</p> : null}
      </Panel>
      {confirm ? (
        <Dialog title={F.acceptContact} onClose={() => setConfirm(null)}>
          <p className="font-medium">{confirm.name}</p>
          <p className="text-muted">{F.confirmContact}</p>
          <p role="alert" className="mt-2 min-h-5 text-sm text-danger">{error ? F.failed : ''}</p>
          <div className="mt-2 flex gap-2">
            <Button variant="primary" disabled={busy} onClick={() => void accept(confirm)}>{F.acceptContact}</Button>
            <Button onClick={() => setConfirm(null)}>{COPY.decision.cancel}</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
