import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BalancePanel } from '../../components/Balance';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { HoldCard, ReleasedCard } from '../../components/Holds';
import { Logo } from '../../components/Logo';
import { MovementRow } from '../../components/Movement';
import { SaveSuggestionCard } from '../../components/SaveSuggestion';
import { Screen } from '../../components/Screen';
import { ErrorState, Skeleton } from '../../components/States';
import { Txt } from '../../components/Txt';
import { api } from '../../lib/api';
import { homeHolds } from '../../lib/clock';
import { openIfDemo } from '../../lib/demo-gate';
import { isDemo } from '../../lib/env';
import { useNow } from '../../lib/hooks';
import { payersToAsk } from '../../lib/payers';
import { useResource } from '../../lib/resource';
import { useRoom } from '../../lib/room';
import { useSession } from '../../lib/session';
import { t, tOr } from '../../lib/t';
import { useAnswered } from '../../lib/use-answered';

export default function Inicio() {
  const router = useRouter();
  const { firstName, userId } = useSession();
  const answered = useAnswered(userId);
  const { room } = useRoom();
  const hello = Math.min(30, Math.round((30 * room) / 350));
  const now = useNow(60_000);
  const holds = useResource('holds', ['holds'], api.holds);
  const summary = useResource('money', ['money'], api.moneySummary);
  const movements = useResource('movements', ['movements'], api.movements);
  const all = [holds, summary, movements];
  const reloadAll = () => all.forEach((r) => r.reload());
  const home = homeHolds(holds.data?.holds ?? [], now);
  const unknown = payersToAsk(movements.data?.movements ?? [], answered);

  return (
    <Screen
      tab
      gap={14}
      header={
        <View style={styles.top}>
          {firstName === null ? <View /> : <Txt variant="title" style={[styles.hello, { fontSize: hello, letterSpacing: -0.045 * hello }]}>{tOr('UI_GREETING', { name: firstName }, t('UI_APP_NAME'))}</Txt>}
          <Logo onLongPress={openIfDemo(isDemo, () => router.push('/demo'))} />
        </View>
      }
      onRefresh={() => all.forEach((r) => r.refresh())}
      refreshing={all.some((r) => r.refreshing)}
    >
      {holds.data === null && holds.error ? <ErrorState id={holds.error} onRetry={reloadAll} /> : null}
      {summary.loading ? <Skeleton rows={2} /> : null}
      {summary.data === null && summary.error && !holds.error ? <ErrorState id={summary.error} onRetry={summary.reload} /> : null}
      {summary.data ? <BalancePanel balances={summary.data.balances} /> : null}

      {home.active.map((h) => (
        <HoldCard key={h.id} hold={h} />
      ))}
      {home.released.map((h) => (
        <ReleasedCard key={h.id} hold={h} />
      ))}

      {unknown.map((m) => (
        <Card key={m.id} tone="warn">
          <Txt variant="row" color="warn">
            {tOr('MSG_PAYER_UNEXPECTED', { payer_name: m.counterparty_name }, t('UI_PAYER_UNEXPECTED'))}
          </Txt>
          <Button small label={t('UI_PAYER_REVIEW')} onPress={() => router.push(`/avisos/pagador/${m.id}`)} />
        </Card>
      ))}
      {summary.data ? <SaveSuggestionCard suggestion={summary.data.pending_suggestion} /> : null}

      <Txt variant="heading" style={styles.section}>
        {t('UI_MOVEMENTS_TITLE')}
      </Txt>
      {movements.loading ? <Skeleton rows={1} /> : null}
      {movements.data === null && movements.error && !holds.error && !summary.error ? <ErrorState id={movements.error} onRetry={movements.reload} /> : null}
      {movements.data ? (
        <Card style={styles.list}>
          {movements.data.movements.length === 0 ? <Txt color="soft">{t('UI_MOVEMENTS_EMPTY')}</Txt> : null}
          {movements.data.movements.slice(0, 6).map((m) => (
            <MovementRow key={m.id} movement={m} />
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 2 },
  hello: { flexShrink: 1 },
  section: { marginTop: 4 },
  list: { gap: 16, paddingVertical: 16 },
});
