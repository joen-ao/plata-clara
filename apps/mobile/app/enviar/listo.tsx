import { renderReceived } from '@plata-clara/core';
import { Redirect, useRouter } from 'expo-router';
import { SimulatedBadge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { End } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { Success } from '../../components/Success';
import { drafts } from '../../lib/drafts';
import { t } from '../../lib/t';

export default function Listo() {
  const router = useRouter();
  const sent = drafts.sent;
  if (sent === null) return <Redirect href="/mi-plata" />;
  return (
    <Screen title={t('UI_SEND_DONE_TITLE')} aside={<SimulatedBadge />}>
      <Success look="countries" text={renderReceived(sent.message)} />
      <End>
        <Button label={t('UI_CARD_SHARE_FAMILY')} onPress={() => router.push('/enviar/tarjeta')} />
        <Button
          label={t('UI_FINISH')}
          tone="ghost"
          onPress={() => {
            drafts.sendAmount = null;
            router.dismissTo('/mi-plata');
          }}
        />
      </End>
    </Screen>
  );
}
