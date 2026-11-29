import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SimulatedBadge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Icon } from '../../../components/Icon';
import { Row } from '../../../components/Row';
import { SaveSuggestionCard } from '../../../components/SaveSuggestion';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { money } from '../../../lib/labels';
import { useResource } from '../../../lib/resource';
import { signOut } from '../../../lib/session';
import { t } from '../../../lib/t';
import { theme } from '../../../lib/theme';

export default function MiPlata() {
  const router = useRouter();
  const res = useResource('money', ['money'], api.moneySummary);
  return (
    <Screen title={t('UI_TAB_MONEY')} aside={<SimulatedBadge />} onRefresh={res.refresh} refreshing={res.refreshing}>
      {res.loading ? <Skeleton /> : null}
      {res.data === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {res.data ? (
        <>
          <Card tone="deep" style={styles.balances}>
            <Txt variant="label" color="onDeepSoft">
              {t('UI_BALANCE_AVAILABLE')}
            </Txt>
            {res.data.balances.map((b, i) => (
              <View key={b.currency}>
                <Txt variant={i === 0 ? 'hero' : 'heading'} accessibilityRole="text" color="onBrand">
                  {money(b.available)}
                </Txt>
                {b.held.value > 0 ? <Txt color="onDeepSoft">{t('UI_BALANCE_HELD', { amount: b.held })}</Txt> : null}
              </View>
            ))}
          </Card>
          <Card style={styles.jar}>
            <View style={styles.bubble}>
              <Icon name="jar" size={30} color={theme.color.warn} />
            </View>
            <View style={styles.flex}>
              <Txt variant="label" color="soft">
                {t('UI_SAVINGS')}
              </Txt>
              <Txt variant="display">{money(res.data.savings.balance)}</Txt>
            </View>
          </Card>
          <SaveSuggestionCard suggestion={res.data.pending_suggestion} />
          <Row big icon="send" title={t('UI_SEND_MOM')} subtitle={t('UI_SEND_MOM_HINT')} onPress={() => router.push('/enviar')} />
        </>
      ) : null}
      <Button label={t('UI_SIGN_OUT')} tone="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  balances: { gap: 8, paddingVertical: 26 },
  jar: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  bubble: { width: 60, height: 60, borderRadius: 30, backgroundColor: theme.color.warnBg, alignItems: 'center', justifyContent: 'center' },
});
