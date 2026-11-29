import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '../../../components/Button';
import { End } from '../../../components/Card';
import { CaseClock } from '../../../components/CaseClock';
import { ReleasedCard } from '../../../components/Holds';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Success } from '../../../components/Success';
import { api } from '../../../lib/api';
import { useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';

export default function Enviado() {
  const router = useRouter();
  const { holdId } = useLocalSearchParams<{ holdId: string }>();
  const res = useResource(`hold:${holdId}`, ['holds'], () => api.hold(holdId));
  return (
    <Screen>
      {res.data?.status === 'released' ? <ReleasedCard full hold={res.data} /> : <Success look="document" text={t('MSG_CASE_SENT')} />}
      {res.loading ? <Skeleton rows={1} /> : null}
      {res.data === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {res.data ? <CaseClock hold={res.data} /> : null}
      <End>
        <Button label={t('UI_GO_HOME')} onPress={() => router.dismissTo('/')} />
      </End>
    </Screen>
  );
}
