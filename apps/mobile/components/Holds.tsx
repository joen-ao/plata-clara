import type { mobile } from '@plata-clara/core';
import { HOLD_STATUS_MESSAGE } from '@plata-clara/core';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { elapsedMinutes } from '../lib/clock';
import { useReduceMotion } from '../lib/hooks';
import { docLabel, money } from '../lib/labels';
import { useRoom } from '../lib/room';
import { t, tOr } from '../lib/t';
import { Amount } from './Amount';
import { CheckArt, SealArt } from './Art';
import { Badge, Tag } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Night } from './Night';
import { Txt } from './Txt';

type Hold = z.infer<typeof mobile.HoldsRes>['holds'][number];

const missingText = (hold: Pick<Hold, 'missing_item'>): string =>
  hold.missing_item === null ? t('UI_CLOCK_MORE_INFO') : tOr('MSG_CASE_MISSING_ITEM', { doc_name: hold.missing_item }, docLabel(hold.missing_item));

/** Etiqueta del estado, igual con o sin nada más sobre el caso. */
function StatusTag({ status, night = false }: { status: Hold['status']; night?: boolean }) {
  if (status === 'more_info') return <Tag label={t('UI_CLOCK_MORE_INFO')} tone="warn" />;
  if (status === 'rejected') return <Badge label={t(HOLD_STATUS_MESSAGE.rejected)} tone="neutral" />;
  return <Tag label={t(HOLD_STATUS_MESSAGE[status])} tone={status === 'awaiting_docs' || night ? 'violet' : 'lilac'} />;
}

export function HoldCard({ hold }: { hold: Hold }) {
  const router = useRouter();
  const { room } = useRoom();
  const needsDoc = hold.status === 'awaiting_docs' || hold.status === 'more_info';
  const rejected = hold.status === 'rejected';
  return (
    <Card style={styles.card}>
      {rejected ? (
        <Txt variant="small" color="faint">
          {t(hold.public_category)}
        </Txt>
      ) : (
        <StatusTag status={hold.status} />
      )}
      <Amount value={money(hold.amount)} max={24} room={room - 40} />
      {rejected ? <StatusTag status={hold.status} /> : <Txt color="soft">{hold.status === 'more_info' ? missingText(hold) : t('MSG_HOLD_SOURCE_OF_FUNDS', { amount: hold.amount })}</Txt>}
      <View style={styles.go}>
        <Button small label={t(needsDoc ? 'UI_HOLD_SEE_MISSING' : 'UI_HOLD_SEE_CASE')} tone={needsDoc ? 'primary' : 'secondary'} onPress={() => router.push(`/retencion/${hold.id}`)} />
      </View>
    </Card>
  );
}

/** Encabezado del caso. */
export function HoldPanel({ hold }: { hold: Hold }) {
  const { room } = useRoom();
  if (hold.status === 'rejected')
    return (
      <Card style={styles.card}>
        <Txt variant="small" color="faint">
          {t(hold.public_category)}
        </Txt>
        <Amount value={money(hold.amount)} max={44} room={room - 40} />
        <StatusTag status={hold.status} />
      </Card>
    );
  return (
    <Night>
      <StatusTag status={hold.status} night />
      <Amount value={money(hold.amount)} max={44} room={room - 44} color="onNight" />
      {hold.status === 'more_info' ? (
        <Txt variant="row" color="onNight">
          {missingText(hold)}
        </Txt>
      ) : (
        <Txt color="onNightSoft">{t('MSG_HOLD_SOURCE_OF_FUNDS', { amount: hold.amount })}</Txt>
      )}
    </Night>
  );
}

/** En Inicio va corta; en el caso, con el dibujo completo. */
export function ReleasedCard({ hold, full = false }: { hold: Hold; full?: boolean }) {
  const reduce = useReduceMotion();
  const { room } = useRoom();
  const big = Math.min(34, Math.round((34 * room) / 350));
  const enter = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduce) return;
    enter.setValue(0.96);
    Animated.spring(enter, { toValue: 1, friction: 6, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [reduce, enter]);
  return (
    <Animated.View style={{ transform: [{ scale: enter }] }}>
      <Night shape={full ? 'tall' : 'panel'} art={full ? <CheckArt top={6} /> : null} style={full ? styles.full : styles.short}>
        {full ? null : <SealArt />}
        <View accessibilityLiveRegion="polite" style={styles.texts}>
          <Txt variant={full ? 'page' : 'title'} center={full} color="onNight" style={full ? { fontSize: big, lineHeight: big + 4, letterSpacing: -0.045 * big } : null}>
            {t('MSG_CASE_RELEASED', { elapsed: elapsedMinutes(hold.created_at, hold.released_at ?? hold.created_at) })}
          </Txt>
          <Amount value={money(hold.amount)} max={20} room={room - 44} color="mint" center={full} spacing={0} />
        </View>
      </Night>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  card: { gap: 10 },
  go: { paddingTop: 4 },
  short: { gap: 18, paddingVertical: 28, paddingHorizontal: 24 },
  full: { minHeight: 392, paddingTop: 256, paddingBottom: 28, justifyContent: 'flex-end' },
  texts: { gap: 8 },
});
