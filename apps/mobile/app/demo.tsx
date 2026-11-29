import type { CatalogId, mobile } from '@plata-clara/core';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import type { z } from 'zod';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { ErrorNote, ErrorState, Skeleton } from '../components/States';
import { Txt } from '../components/Txt';
import { api } from '../lib/api';
import { drafts } from '../lib/drafts';
import { isDemo } from '../lib/env';
import { useAction } from '../lib/hooks';
import { invalidate, useResource } from '../lib/resource';
import { t } from '../lib/t';

type Event = z.input<typeof mobile.DemoEventReq>;
const ADAPTER = { mock: 'UI_DEMO_ADAPTER_MOCK' } as const satisfies Record<z.infer<typeof mobile.DemoStatusRes>['adapter'], CatalogId>;
type DemoLabel = 'UI_DEMO_PAYER' | 'UI_DEMO_HOLD' | 'UI_DEMO_SMS';
const EVENTS: readonly { label: DemoLabel; event: Event }[] = [
  { label: 'UI_DEMO_PAYER', event: { type: 'incoming_payment', scenario: 'carla_unexpected' } },
  { label: 'UI_DEMO_HOLD', event: { type: 'hold', scenario: 'brightline_nov' } },
  { label: 'UI_DEMO_SMS', event: { type: 'fake_sms', scenario: 'llave_bloqueada' } },
];

/** El permiso lo da el servidor (DEMO_MODE=seed y sesión sintética): aquí no hay ninguna clave. */
export default function Demo() {
  return isDemo ? <Panel /> : <Redirect href="/" />;
}

function Status() {
  const res = useResource('demo', ['demo'], api.demoStatus);
  if (res.loading) return <Skeleton rows={1} />;
  if (res.data === null) return <ErrorState id={res.error ?? 'MSG_GENERIC_ERROR'} onRetry={res.reload} />;
  return (
    <Card style={styles.status}>
      <Txt variant="heading">{t('UI_DEMO_STATUS')}</Txt>
      <Txt color="soft">{t('UI_DEMO_CACHE_HITS', { count: res.data.cache_hits })}</Txt>
      <Txt color="soft">{t('UI_DEMO_CACHE_MISSES', { count: res.data.cache_misses })}</Txt>
      <Badge label={t(ADAPTER[res.data.adapter])} />
    </Card>
  );
}

function Panel() {
  const router = useRouter();
  const action = useAction();
  const [done, setDone] = useState<DemoLabel | null>(null);

  const fire = (label: DemoLabel, event: Event) =>
    action.run(async () => {
      setDone(null);
      await api.demoEvent(event);
      invalidate('holds', 'notices', 'movements', 'money', 'sources', 'demo');
      setDone(label);
    });

  return (
    <Screen title={t('UI_DEMO_TITLE')} back gap={12}>
      {action.error ? <ErrorNote id={action.error} /> : null}
      {EVENTS.map(({ label, event }) => (
        <Button key={label} label={t(label)} tone="secondary" disabled={action.busy} onPress={() => fire(label, event)} />
      ))}
      <Button
        label={t('UI_DEMO_CONTRACT')}
        onPress={() => {
          drafts.income = { type: 'client', messageId: 'MSG_FILE_REVIEW' };
          router.push('/expediente/documento');
        }}
      />
      <Button
        label={t('UI_DEMO_DICTATION')}
        onPress={() => {
          drafts.income = null;
          drafts.demoTranscript = t('UI_DEMO_DICTATION_TEXT');
          router.push('/expediente/voz');
        }}
      />
      {done === null ? null : <Badge label={`${t(done)} · ${t('UI_DEMO_DONE')}`} />}
      <Status />
    </Screen>
  );
}
const styles = StyleSheet.create({ status: { marginTop: 8 } });
