import type { mobile } from '@plata-clara/core';
import { HOLD_STATUS_MESSAGE } from '@plata-clara/core';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { elapsedMinutes } from '../lib/clock';
import { useReduceMotion } from '../lib/hooks';
import { docLabel, money } from '../lib/labels';
import { t, tOr } from '../lib/t';
import { theme } from '../lib/theme';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { Txt } from './Txt';

type Hold = z.infer<typeof mobile.HoldsRes>['holds'][number];

/** Etiqueta del estado, igual con o sin nada más sobre el caso. */
export const holdStatusText = (hold: Pick<Hold, 'status' | 'missing_item'>): string => {
  if (hold.status === 'more_info') return hold.missing_item === null ? t('UI_CLOCK_MORE_INFO') : tOr('MSG_CASE_MISSING_ITEM', { doc_name: hold.missing_item }, docLabel(hold.missing_item));
  return t(HOLD_STATUS_MESSAGE[hold.status]);
};

export function HoldCard({ hold }: { hold: Hold }) {
  const router = useRouter();
  const needsDoc = hold.status === 'awaiting_docs' || hold.status === 'more_info';
  return (
    <Card>
      <View style={styles.top}>
        <Badge label={holdStatusText(hold)} tone={needsDoc ? 'warn' : 'neutral'} />
        <Txt variant="label" color="soft">
          {t(hold.public_category)}
        </Txt>
      </View>
      <Txt variant="display">{money(hold.amount)}</Txt>
      {hold.status === 'rejected' ? null : <Txt>{t('MSG_HOLD_SOURCE_OF_FUNDS', { amount: hold.amount })}</Txt>}
      <Button label={t(needsDoc ? 'UI_HOLD_SEE_MISSING' : 'UI_HOLD_SEE_CASE')} tone={needsDoc ? 'primary' : 'secondary'} onPress={() => router.push(`/retencion/${hold.id}`)} />
    </Card>
  );
}

export function ReleasedCard({ hold }: { hold: Hold }) {
  const reduce = useReduceMotion();
  const enter = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduce) return;
    enter.setValue(0.96);
    Animated.spring(enter, { toValue: 1, friction: 6, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [reduce, enter]);
  return (
    <Animated.View style={{ transform: [{ scale: enter }] }}>
      <Card tone="mint" style={styles.released}>
        <View style={styles.seal}>
          <Icon name="check" size={26} color={theme.color.onBrand} />
        </View>
        <View accessibilityLiveRegion="polite" style={styles.top}>
          <Txt variant="heading">{t('MSG_CASE_RELEASED', { elapsed: elapsedMinutes(hold.created_at, hold.released_at ?? hold.created_at) })}</Txt>
          <Txt variant="display" color="brand">
            {money(hold.amount)}
          </Txt>
        </View>
      </Card>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  top: { gap: 8 },
  released: { gap: 14 },
  seal: { width: 52, height: 52, borderRadius: 26, backgroundColor: theme.color.brand, alignItems: 'center', justifyContent: 'center' },
});
