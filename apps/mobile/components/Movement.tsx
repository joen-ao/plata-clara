import type { mobile } from '@plata-clara/core';
import { StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { money, movementStatus } from '../lib/labels';
import { t } from '../lib/t';
import { Row } from './Row';
import { Txt } from './Txt';

type Movement = z.infer<typeof mobile.MovementPublic>;

export function MovementRow({ movement }: { movement: Movement }) {
  const incoming = movement.direction === 'in';
  return (
    <Row
      icon={incoming ? 'coin' : 'send'}
      title={movement.counterparty_name}
      subtitle={t('UI_DATETIME', { when: movement.occurred_at })}
      end={
        <View style={styles.end} accessible accessibilityLabel={`${t(incoming ? 'UI_MOVEMENT_IN' : 'UI_MOVEMENT_OUT')} ${money(movement.amount)}. ${movementStatus(movement.status)}`}>
          <Txt variant="strong" color={incoming ? 'brand' : 'ink'} style={styles.amount}>
            {incoming ? '+' : '−'}
            {money(movement.amount)}
          </Txt>
          <Txt variant="small" color="soft">
            {movementStatus(movement.status)}
          </Txt>
        </View>
      }
    />
  );
}
const styles = StyleSheet.create({ end: { alignItems: 'flex-end', maxWidth: '48%' }, amount: { fontVariant: ['tabular-nums'] } });
