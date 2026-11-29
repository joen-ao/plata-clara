import { renderReceived } from '@plata-clara/core';
import { Redirect, useRouter } from 'expo-router';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { End } from '../../../components/Card';
import { Success } from '../../../components/Success';
import { Screen } from '../../../components/Screen';
import { drafts } from '../../../lib/drafts';
import { t } from '../../../lib/t';

export default function Listo() {
  const router = useRouter();
  const saved = drafts.saved;
  if (saved === null) return <Redirect href="/expediente" />;
  const holdId = saved.holdId;
  return (
    <Screen>
      <Success text={renderReceived(saved.res.message)}>
        <Badge label={t('MSG_FILE_UNDER_REVIEW')} tone="light" />
      </Success>
      <End>
        {holdId === undefined ? null : <Button label={t('UI_HOLD_BACK')} onPress={() => router.dismissTo(`/retencion/${holdId}`)} />}
        <Button label={t('UI_FILE_TITLE')} tone={holdId === undefined ? 'primary' : 'secondary'} onPress={() => router.dismissTo('/expediente')} />
        <Button label={t('UI_FILE_ADD')} tone={holdId === undefined ? 'secondary' : 'ghost'} onPress={() => router.dismissTo('/expediente/nuevo')} />
      </End>
    </Screen>
  );
}
