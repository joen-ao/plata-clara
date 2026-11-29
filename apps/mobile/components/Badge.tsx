import { StyleSheet, View } from 'react-native';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Txt } from './Txt';

type Tone = 'violet' | 'lilac' | 'warn' | 'neutral' | 'light';
const INK = { violet: 'onNight', lilac: 'violetDeep', warn: 'warn', neutral: 'neutralInk', light: 'violetDeep' } as const;
interface Props {
  label: string;
  tone?: Tone;
}

/** Estado en una frase corta. */
export function Badge({ label, tone = 'lilac' }: Props) {
  return (
    <View style={[styles.base, styles[tone]]}>
      <Txt variant="small" weight={600} color={INK[tone]}>
        {label}
      </Txt>
    </View>
  );
}
/** Etiqueta en mayúsculas (solo en la vista: el texto accesible no cambia). */
export function Tag({ label, tone = 'violet' }: Props) {
  return (
    <View style={[styles.tag, styles[tone]]}>
      <Txt variant="tag" color={INK[tone]}>
        {label}
      </Txt>
    </View>
  );
}
/** Obligatorio en toda pantalla de F5. */
export function SimulatedBadge() {
  return <Tag label={t('MSG_SIMULATED_BADGE')} tone="lilac" />;
}
const styles = StyleSheet.create({
  base: { alignSelf: 'flex-start', borderRadius: theme.pill, paddingHorizontal: 14, paddingVertical: 6 },
  tag: { alignSelf: 'flex-start', borderRadius: theme.pill, paddingHorizontal: 12, paddingVertical: 6 },
  violet: { backgroundColor: theme.color.violet },
  lilac: { backgroundColor: theme.color.lilac },
  warn: { backgroundColor: theme.color.warnBg },
  neutral: { backgroundColor: theme.color.neutral },
  light: { backgroundColor: theme.color.card },
});
