import { Redirect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { View, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { SimulatedBadge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Choice } from '../../components/Choice';
import { FamilyCard, type FamilyCardProps } from '../../components/FamilyCard';
import { Screen } from '../../components/Screen';
import { ErrorNote } from '../../components/States';
import { Txt } from '../../components/Txt';
import { drafts } from '../../lib/drafts';
import { useAction } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import { t } from '../../lib/t';
import { bogotaDate } from '../../lib/today';

export default function Tarjeta() {
  const { firstName } = useSession();
  const ref = useRef<HostInstance>(null);
  const action = useAction();
  const [status, setStatus] = useState<FamilyCardProps['status']>('on_the_way');
  const [unavailable, setUnavailable] = useState(false);
  if (drafts.sent === null) return <Redirect href="/mi-plata" />;

  // La persona elige el canal en la hoja del sistema; la app no envía nada por su cuenta.
  const share = () =>
    action.run(async () => {
      if (!(await Sharing.isAvailableAsync())) return setUnavailable(true);
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
    });

  return (
    <Screen title={t('UI_CARD_TITLE')} back aside={<SimulatedBadge />}>
      <View ref={ref} collapsable={false}>
        <FamilyCard status={status} senderFirstName={firstName} date={bogotaDate(Date.now())} />
      </View>
      <Choice
        label={t('UI_CARD_TITLE')}
        value={status}
        onChange={setStatus}
        options={[{ value: 'on_the_way', label: t('CARD_ON_THE_WAY') }, { value: 'sent', label: t('CARD_SENT') }]}
      />
      {unavailable ? (
        <Card tone="warn">
          <Txt color="warn" accessibilityRole="alert">
            {t('UI_CARD_UNAVAILABLE')}
          </Txt>
        </Card>
      ) : null}
      {action.error ? <ErrorNote id={action.error} /> : null}
      <Button label={t('UI_CARD_SHARE')} icon="send" busy={action.busy} onPress={share} />
    </Screen>
  );
}
