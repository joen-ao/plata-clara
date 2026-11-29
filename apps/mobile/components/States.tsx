import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { ErrorId } from '../lib/api-client';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { Txt } from './Txt';

export function ErrorNote({ id }: { id: ErrorId }) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.note}>
      <Icon name="warn" size={20} color={theme.color.warn} />
      <Txt color="warn" style={styles.flex}>
        {t(id)}
      </Txt>
    </View>
  );
}

export function ErrorState({ id, onRetry }: { id: ErrorId; onRetry: () => void }) {
  return (
    <Card>
      <ErrorNote id={id} />
      <Button label={t('UI_RETRY')} tone="secondary" onPress={onRetry} />
    </Card>
  );
}

/** Siluetas quietas: sin brillo en movimiento. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t('UI_LOADING')} style={styles.skeleton}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.block, { height: i === 0 ? 132 : 76, opacity: 1 - i * 0.2 }]} />
      ))}
    </View>
  );
}

export function Working({ label }: { label: string }) {
  return (
    <Card style={styles.working}>
      <ActivityIndicator size="large" color={theme.color.brand} />
      <Txt variant="strong" center accessibilityLiveRegion="polite">
        {label}
      </Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  note: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: theme.color.warnBg, borderRadius: theme.radiusSm, padding: 14 },
  skeleton: { gap: 16 },
  block: { borderRadius: theme.radius, backgroundColor: theme.color.track },
  working: { alignItems: 'center', paddingVertical: 48, gap: 20 },
});
