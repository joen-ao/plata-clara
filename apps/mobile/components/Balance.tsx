import type { mobile } from '@plata-clara/core';
import { StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { money } from '../lib/labels';
import { useRoom } from '../lib/room';
import { t } from '../lib/t';
import { Amount } from './Amount';
import { CoinArt } from './Art';
import { Night } from './Night';
import { Txt } from './Txt';

type Balances = z.infer<typeof mobile.MoneySummaryRes>['balances'];

/** El dibujo vive en la franja de arriba y el monto debajo: con ningún monto se tocan. */
export function BalancePanel({ balances, size = 44 }: { balances: Balances; size?: number }) {
  const { room } = useRoom();
  const [main, ...rest] = balances;
  if (main === undefined) return null;
  return (
    <Night art={<CoinArt />} style={styles.panel}>
      <Txt weight={500} color="onNightSoft">
        {t('UI_BALANCE_AVAILABLE')}
      </Txt>
      <View style={styles.amounts}>
        <Amount value={money(main.available)} max={size} room={room - 44} color="onNight" />
        {main.held.value > 0 ? <Txt color="onNightSoft">{t('UI_BALANCE_HELD', { amount: main.held })}</Txt> : null}
        {rest.map((b) => (
          <View key={b.currency}>
            <Txt color="onNightSoft">{money(b.available)}</Txt>
            {b.held.value > 0 ? <Txt color="onNightSoft">{t('UI_BALANCE_HELD', { amount: b.held })}</Txt> : null}
          </View>
        ))}
      </View>
    </Night>
  );
}
const styles = StyleSheet.create({
  panel: { minHeight: 168, paddingVertical: 22, justifyContent: 'space-between', gap: 46 },
  amounts: { gap: 2 },
});
