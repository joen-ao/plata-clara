import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Platform, StyleSheet, View } from 'react-native';
import type { ErrorId } from '../lib/api-client';
import { useReduceMotion } from '../lib/hooks';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { MicRingsArt, ReadingArt } from './Art';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { Night } from './Night';
import { Txt } from './Txt';

export function ErrorNote({ id }: { id: ErrorId }) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.note}>
      <Icon name="warn" size={20} color={theme.color.warn} />
      <Txt weight={500} color="warn" style={styles.flex}>
        {t(id)}
      </Txt>
    </View>
  );
}

export function ErrorState({ id, onRetry }: { id: ErrorId; onRetry: () => void }) {
  const offline = id === 'MSG_OFFLINE';
  return (
    <Card style={offline ? styles.offline : null}>
      {offline ? (
        <View style={styles.bubble}>
          <Icon name="offline" size={28} color={theme.color.warn} />
        </View>
      ) : null}
      <Txt variant={offline ? 'display' : 'row'} accessibilityRole="alert" accessibilityLiveRegion="polite">
        {t(id)}
      </Txt>
      <Button label={t('UI_RETRY')} tone={offline ? 'primary' : 'secondary'} onPress={onRetry} />
    </Card>
  );
}

/** Por seguridad no se explica más: es un texto fijo del catálogo. */
export function Deflect({ id }: { id: 'MSG_GUARD_DEFLECT' }) {
  return (
    <Card tone="lilac">
      <Txt variant="button" weight={500} color="violetInk" accessibilityRole="alert">
        {t(id)}
      </Txt>
    </Card>
  );
}

/** Siluetas quietas: sin brillo en movimiento. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t('UI_LOADING')} style={styles.skeleton}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.block, { height: i === 0 ? 168 : 88, opacity: 1 - i * 0.25 }]} />
      ))}
    </View>
  );
}

/** Se mueve solo mientras se lee el documento y solo si la persona permite animaciones. */
function ScanLine() {
  const reduce = useReduceMotion();
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) {
      y.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: 1, duration: 1300, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(y, { toValue: 0, duration: 1300, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, y]);
  return <Animated.View style={[styles.scan, { transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, 96] }) }] }]} />;
}

/** Espera con dibujo para documentos y voz; sin él, una tarjeta corta. */
export function Working({ label, art }: { label: string; art?: 'document' | 'voice' }) {
  const text = (
    <Txt variant={art ? 'display' : 'strong'} center color={art ? 'onNight' : 'ink'} accessibilityLiveRegion="polite">
      {label}
    </Txt>
  );
  if (art === undefined)
    return (
      <Card style={styles.working}>
        <ActivityIndicator size="large" color={theme.color.violet} />
        {text}
      </Card>
    );
  return (
    <Night
      art={
        art === 'document' ? (
          <>
            <ReadingArt />
            <ScanLine />
          </>
        ) : (
          <View style={styles.voice}>
            <MicRingsArt strong />
          </View>
        )
      }
      style={styles.reading}
    >
      {art === 'voice' ? (
        <View style={styles.mic}>
          <Icon name="mic" size={36} color={theme.color.onNight} />
        </View>
      ) : null}
      {text}
    </Night>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  note: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: theme.color.warnBg, borderRadius: theme.radiusSm, padding: 16 },
  offline: { paddingVertical: 28, paddingHorizontal: 24, gap: 18 },
  bubble: { width: 60, height: 60, borderRadius: 30, backgroundColor: theme.color.warnBg, alignItems: 'center', justifyContent: 'center' },
  skeleton: { gap: 14 },
  block: { borderRadius: theme.radius, backgroundColor: theme.color.track },
  working: { alignItems: 'center', paddingVertical: 40, gap: 18 },
  reading: { minHeight: 440, paddingTop: 340, paddingBottom: 34, paddingHorizontal: 24, justifyContent: 'flex-end', alignItems: 'center' },
  scan: { position: 'absolute', top: 120, alignSelf: 'center', left: '28%', right: '28%', height: 4, borderRadius: 2, backgroundColor: theme.color.mint, pointerEvents: 'none' },
  voice: { position: 'absolute', top: 60, left: 0, right: 0, height: 240, pointerEvents: 'none' },
  mic: { position: 'absolute', top: 114, width: 92, height: 92, borderRadius: 46, borderWidth: 3, borderColor: theme.color.mint, backgroundColor: theme.color.violet, alignItems: 'center', justifyContent: 'center' },
});
