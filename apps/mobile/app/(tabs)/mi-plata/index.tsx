import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Amount } from '../../../components/Amount';
import { SimulatedBadge } from '../../../components/Badge';
import { BalancePanel } from '../../../components/Balance';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Flag } from '../../../components/Flag';
import { MovementRow } from '../../../components/Movement';
import { Row } from '../../../components/Row';
import { SaveSuggestionCard } from '../../../components/SaveSuggestion';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { money } from '../../../lib/labels';
import { useResource } from '../../../lib/resource';
import { signOut } from '../../../lib/session';
import { useRoom } from '../../../lib/room';
import { fitSize } from '../../../lib/text';
import { t } from '../../../lib/t';

const RECENT = 3;

export default function MiPlata() {
  const router = useRouter();
  const { room, scale } = useRoom();
  const res = useResource('money', ['money'], api.moneySummary);
  const movements = useResource('movements', ['movements'], api.movements);
  const recent = movements.data?.movements.slice(0, RECENT) ?? [];
  const saved = res.data ? money(res.data.savings.balance) : '';
  // Junto al nombre si cabe con letra cómoda; si no, el monto baja a su renglón.
  const aside = room - 40 - 134 - 14;
  const beside = fitSize(saved, 22, aside, scale) >= 17 ? aside : room - 40;
  const refresh = () => {
    res.refresh();
    movements.refresh();
  };
  return (
    <Screen tab gap={14} title={t('UI_TAB_MONEY')} titleLook="page" aside={<SimulatedBadge />} onRefresh={refresh} refreshing={res.refreshing}>
      {res.loading ? <Skeleton /> : null}
      {res.data === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {res.data ? (
        <>
          <BalancePanel balances={res.data.balances} size={48} />
          <Card>
            <Row short icon="jar" title={t('UI_SAVINGS')} end={<Amount value={saved} max={22} room={beside} />} />
          </Card>
          <SaveSuggestionCard suggestion={res.data.pending_suggestion} />
          <Row
            look="card"
            icon="send"
            title={t('UI_SEND_MOM')}
            subtitle={t('UI_SEND_MOM_HINT')}
            end={<Flag country="VE" size={36} />}
            onPress={() => router.push('/enviar')}
          />
        </>
      ) : null}
      {res.data && recent.length > 0 ? (
        <>
          <Txt variant="heading" style={styles.section}>
            {t('UI_MOVEMENTS_TITLE')}
          </Txt>
          <Card style={styles.list}>
            {recent.map((m) => (
              <MovementRow key={m.id} movement={m} />
            ))}
          </Card>
        </>
      ) : null}
      <View style={styles.out}>
        <Button label={t('UI_SIGN_OUT')} tone="ghost" onPress={() => void signOut()} />
      </View>
    </Screen>
  );
}
const styles = StyleSheet.create({
  section: { marginTop: 4 },
  list: { gap: 16 },
  out: { marginTop: 'auto' },
});
