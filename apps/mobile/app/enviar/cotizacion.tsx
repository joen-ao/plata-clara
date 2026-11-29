import { Money, PersonName, renderReceived, type mobile } from '@plata-clara/core';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { SimulatedBadge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Icon } from '../../components/Icon';
import { MoneyPill } from '../../components/MoneyPill';
import { Night } from '../../components/Night';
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
import { theme } from '../../lib/theme';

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

  const usd = Money.safeParse(preview?.quote.fields['amount_usd']);
  const ves = Money.safeParse(preview?.quote.fields['amount_ves']);
  const sentence = preview ? renderReceived(preview.quote) : '';
  // La primera palabra del mismo texto aprobado nombra lo que sale.
  const sends = sentence.split(' ')[0] ?? '';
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
            <Button label={t(armedAt === null ? 'UI_SEND_FIRST_TAP' : 'UI_SEND_SECOND_TAP')} tone={armedAt === null ? 'ink' : 'primary'} busy={busy} onPress={() => tap(preview)} />
          </>
        ) : null
      }
    >
      {notice ? <ErrorNote id={notice} /> : null}
      {preview === null && error === null ? <Skeleton rows={2} /> : null}
      {error ? <ErrorState id={error} onRetry={() => void load()} /> : null}
      {preview ? (
        <>
          <Night shape="tall" style={styles.panel}>
            {usd.success && ves.success ? (
              <View style={styles.pills} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
                <MoneyPill country="CO" label={sends} value={money(usd.data)} />
                <View style={styles.arrow}>
                  <Icon name="down" size={24} color={theme.color.mint} stroke={2.2} />
                </View>
                <MoneyPill country="VE" label={t('UI_QUOTE_RECEIVES')} value={money(ves.data)} color="violet" />
              </View>
            ) : null}
            <Txt variant="label" weight={400} center color="onNightSoft" style={styles.sentence}>
              {sentence}
            </Txt>
          </Night>
          {preview.trm ? (
            <Card style={styles.trm}>
              <Txt variant="label" weight={400} color="soft">
                {renderReceived(preview.trm)}
              </Txt>
            </Card>
          ) : null}
          <Txt variant="label" color="violetDeep" center>
            {t('UI_QUOTE_VALID', { seconds: secondsLeft })}
          </Txt>
        </>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({
  panel: { paddingHorizontal: 18, paddingVertical: 18, gap: 10 },
  pills: { gap: 10 },
  arrow: { alignItems: 'center' },
  sentence: { paddingTop: 4 },
  trm: { paddingVertical: 18 },
});
