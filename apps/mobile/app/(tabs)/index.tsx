import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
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
import { money } from '../../lib/labels';
import { payersToAsk } from '../../lib/payers';
import { useResource } from '../../lib/resource';
import { useSession } from '../../lib/session';
import { t, tOr } from '../../lib/t';
import { theme } from '../../lib/theme';
import { useAnswered } from '../../lib/use-answered';

export default function Inicio() {
  const router = useRouter();
  const { firstName, userId } = useSession();
  const answered = useAnswered(userId);
  const now = useNow(60_000);
  const holds = useResource('holds', ['holds'], api.holds);
  const summary = useResource('money', ['money'], api.moneySummary);
  const movements = useResource('movements', ['movements'], api.movements);
  const all = [holds, summary, movements];
  const reloadAll = () => all.forEach((r) => r.reload());
  const home = homeHolds(holds.data?.holds ?? [], now);
  const unknown = payersToAsk(movements.data?.movements ?? [], answered);
  const main = summary.data?.balances[0];
  const rest = summary.data?.balances.slice(1) ?? [];

  return (
    <Screen
      header={<Logo onLongPress={openIfDemo(isDemo, () => router.push('/demo'))} />}
      onRefresh={() => all.forEach((r) => r.refresh())}
      refreshing={all.some((r) => r.refreshing)}
    >
      {firstName === null ? null : (
        <Txt variant="title" style={styles.hello}>
          {tOr('UI_GREETING', { name: firstName }, t('UI_APP_NAME'))}
        </Txt>
      )}

      {holds.data === null && holds.error ? <ErrorState id={holds.error} onRetry={reloadAll} /> : null}
      {home.active.map((h) => (
        <HoldCard key={h.id} hold={h} />
      ))}
      {home.released.map((h) => (
        <ReleasedCard key={h.id} hold={h} />
      ))}

      {unknown.map((m) => (
        <Card key={m.id} tone="warn">
          <Txt variant="strong">{tOr('MSG_PAYER_UNEXPECTED', { payer_name: m.counterparty_name }, t('UI_PAYER_UNEXPECTED'))}</Txt>
          <Button label={t('UI_PAYER_REVIEW')} tone="mango" onPress={() => router.push(`/avisos/pagador/${m.id}`)} />
        </Card>
      ))}

      {summary.loading ? <Skeleton rows={2} /> : null}
      {summary.data === null && summary.error && !holds.error ? <ErrorState id={summary.error} onRetry={summary.reload} /> : null}
      {main ? (
        <Card tone="deep" style={styles.balance}>
          <View style={styles.sun} />
          <Txt variant="label" color="onDeepSoft">
            {t('UI_BALANCE_AVAILABLE')}
          </Txt>
          <Txt variant="hero" color="onBrand">
            {money(main.available)}
          </Txt>
          {main.held.value > 0 ? <Txt color="onDeepSoft">{t('UI_BALANCE_HELD', { amount: main.held })}</Txt> : null}
          {rest.map((b) => (
            <Txt key={b.currency} variant="strong" color="onBrand">
              {money(b.available)}
            </Txt>
          ))}
        </Card>
      ) : null}
      {summary.data ? <SaveSuggestionCard suggestion={summary.data.pending_suggestion} /> : null}

      <Txt variant="heading" style={styles.section}>
        {t('UI_MOVEMENTS_TITLE')}
      </Txt>
      {movements.loading ? <Skeleton rows={1} /> : null}
      {movements.data === null && movements.error && !holds.error && !summary.error ? <ErrorState id={movements.error} onRetry={movements.reload} /> : null}
      {movements.data ? (
        <Card>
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
  hello: { marginTop: -4 },
  balance: { gap: 4, paddingVertical: 26 },
  sun: { position: 'absolute', width: 150, height: 150, borderRadius: 75, right: -46, top: -56, backgroundColor: theme.color.mango },
  section: { marginTop: 8 },
});
