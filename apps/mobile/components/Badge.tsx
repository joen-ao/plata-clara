import { StyleSheet, View } from 'react-native';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Txt } from './Txt';

type Tone = 'mint' | 'warn' | 'neutral' | 'mango';
const INK = { mint: 'brand', warn: 'warn', neutral: 'soft', mango: 'ink' } as const;

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return (
    <View style={[styles.base, styles[tone]]}>
      <Txt variant="label" color={INK[tone]}>
        {label}
      </Txt>
    </View>
  );
}
/** Obligatorio en toda pantalla de F5. */
export function SimulatedBadge() {
  return <Badge label={t('MSG_SIMULATED_BADGE')} tone="mango" />;
}
const styles = StyleSheet.create({
  base: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  mint: { backgroundColor: theme.color.mint },
  warn: { backgroundColor: theme.color.warnBg },
  neutral: { backgroundColor: theme.color.track },
  mango: { backgroundColor: theme.color.mango },
});
