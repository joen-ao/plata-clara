import type { CatalogId, mobile } from '@plata-clara/core';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import type { z } from 'zod';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import type { IconName } from '../components/Icon';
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
const EVENTS: readonly { label: DemoLabel; icon: IconName; event: Event }[] = [
  { label: 'UI_DEMO_PAYER', icon: 'person', event: { type: 'incoming_payment', scenario: 'carla_unexpected' } },
  { label: 'UI_DEMO_HOLD', icon: 'clock', event: { type: 'hold', scenario: 'brightline_nov' } },
  { label: 'UI_DEMO_SMS', icon: 'warn', event: { type: 'fake_sms', scenario: 'llave_bloqueada' } },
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
    <Card>
      <Txt variant="heading">{t('UI_DEMO_STATUS')}</Txt>
      <Txt>{t('UI_DEMO_CACHE_HITS', { count: res.data.cache_hits })}</Txt>
      <Txt>{t('UI_DEMO_CACHE_MISSES', { count: res.data.cache_misses })}</Txt>
      <Badge label={t(ADAPTER[res.data.adapter])} tone="mint" />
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
    <Screen title={t('UI_DEMO_TITLE')} back>
      <Txt color="soft">{t('MSG_DEMO_BANNER')}</Txt>
      {action.error ? <ErrorNote id={action.error} /> : null}
      {EVENTS.map(({ label, icon, event }) => (
        <Button key={label} label={t(label)} icon={icon} tone="secondary" disabled={action.busy} onPress={() => fire(label, event)} />
      ))}
      <Button
        label={t('UI_DEMO_CONTRACT')}
        icon="doc"
        onPress={() => {
          drafts.income = { type: 'client', messageId: 'MSG_FILE_REVIEW' };
          router.push('/expediente/documento');
        }}
      />
      <Button
        label={t('UI_DEMO_DICTATION')}
        icon="mic"
        onPress={() => {
          drafts.income = null;
          drafts.demoTranscript = t('UI_DEMO_DICTATION_TEXT');
          router.push('/expediente/voz');
        }}
      />
      {done === null ? null : <Badge label={`${t(done)} · ${t('UI_DEMO_DONE')}`} tone="mint" />}
      <Status />
    </Screen>
  );
}
