import { Money, PersonName, renderReceived, type mobile } from '@plata-clara/core';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { z } from 'zod';
import { SimulatedBadge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { ErrorNote, ErrorState, Skeleton } from '../../components/States';
import { Txt } from '../../components/Txt';
import { api, errorIdOf, type ErrorId } from '../../lib/api';
import { drafts } from '../../lib/drafts';
import { hapticSuccess } from '../../lib/feedback';
import { useNow } from '../../lib/hooks';
import { money } from '../../lib/labels';
import { invalidate } from '../../lib/resource';
import { t, tOr } from '../../lib/t';

type Preview = z.infer<typeof mobile.RemittancePreviewRes>;
/** Dos toques separados: un doble toque accidental no envía plata. */
const MIN_GAP_MS = 500;
const DISARM_MS = 10_000;

export default function Cotizacion() {
  const amount = drafts.sendAmount;
  if (amount === null) return <Redirect href="/enviar" />;
  return <Quote amount={amount} />;
}

function Quote({ amount }: { amount: number }) {
  const router = useRouter();
  const now = useNow(1_000);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<ErrorId | null>(null);
  const [notice, setNotice] = useState<ErrorId | null>(null);
  const [busy, setBusy] = useState(false);
  const [armedAt, setArmedAt] = useState<number | null>(null);
  const alive = useRef(true);
  const sending = useRef(false);

  const load = useCallback(async () => {
    setError(null);
    setPreview(null);
    setArmedAt(null);
    try {
      const res = await api.previewRemittance({ amount_usd: amount, beneficiary_id: 'seed-mama' });
      if (alive.current) setPreview(res);
    } catch (e) {
      if (alive.current) setError(errorIdOf(e));
    }
  }, [amount]);
  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
  }, [load]);
  useEffect(() => {
    if (armedAt === null) return;
    const timer = setTimeout(() => setArmedAt(null), DISARM_MS);
    return () => clearTimeout(timer);
  }, [armedAt]);

  const secondsLeft = preview ? Math.max(0, Math.floor((Date.parse(preview.expires_at) - now) / 1000)) : 0;
  const renew = () => {
    setNotice('MSG_QUOTE_EXPIRED');
    void load();
  };

  const confirm = async (p: Preview) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setNotice(null);
    try {
      drafts.sent = await api.confirmRemittance({ preview_id: p.preview_id, user_confirmed: true, device_auth: 'tap_twice' });
      invalidate('money', 'movements');
      void hapticSuccess();
      router.replace('/enviar/listo');
    } catch (e) {
      const id = errorIdOf(e);
      if (!alive.current) return;
      if (id === 'MSG_QUOTE_EXPIRED') renew();
      else setNotice(id);
      setArmedAt(null);
    } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const tap = (p: Preview) => {
    if (Date.parse(p.expires_at) <= Date.now()) return renew();
    if (armedAt === null) return setArmedAt(Date.now());
    if (Date.now() - armedAt >= MIN_GAP_MS) void confirm(p);
  };

  const ves = Money.safeParse(preview?.quote.fields['amount_ves']);
  const name = PersonName.safeParse(preview?.quote.fields['beneficiary_first_name']);

  return (
    <Screen
      title={name.success ? tOr('MSG_SEND_TITLE', { beneficiary_first_name: name.data }, t('UI_QUOTE_TITLE')) : t('UI_QUOTE_TITLE')}
      back
      aside={<SimulatedBadge />}
      footer={
        preview ? (
          <>
            <Txt center accessibilityLiveRegion="polite">
              {t('MSG_SEND_CONFIRM')}
            </Txt>
            <Button label={t(armedAt === null ? 'UI_SEND_FIRST_TAP' : 'UI_SEND_SECOND_TAP')} tone={armedAt === null ? 'primary' : 'mango'} busy={busy} onPress={() => tap(preview)} />
          </>
        ) : null
      }
    >
      {notice ? <ErrorNote id={notice} /> : null}
      {preview === null && error === null ? <Skeleton rows={2} /> : null}
      {error ? <ErrorState id={error} onRetry={() => void load()} /> : null}
      {preview ? (
        <>
          <Card tone="deep">
            {ves.success ? (
              <>
                <Txt variant="label" color="onDeepSoft">
                  {t('UI_QUOTE_RECEIVES')}
                </Txt>
                <Txt variant="display" color="onBrand">
                  {money(ves.data)}
                </Txt>
              </>
            ) : null}
            <Txt color="onBrand">{renderReceived(preview.quote)}</Txt>
          </Card>
          {preview.trm ? (
            <Card>
              <Txt variant="small" color="soft">
                {renderReceived(preview.trm)}
              </Txt>
            </Card>
          ) : null}
          <Txt variant="label" color="soft" center>
            {t('UI_QUOTE_VALID', { seconds: secondsLeft })}
          </Txt>
        </>
      ) : null}
    </Screen>
  );
}
