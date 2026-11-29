import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { theme } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

type Tone = 'primary' | 'secondary' | 'ghost' | 'ink' | 'light';
interface Props {
  label: string;
  onPress: () => void;
  tone?: Tone;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  /** En fila con otro botón. */
  grow?: boolean;
  /** Dentro de una tarjeta. */
  small?: boolean;
}
const INK = { primary: '#FFFFFF', secondary: theme.color.violetDeep, ghost: theme.color.violet, ink: '#FFFFFF', light: theme.color.violetDeep } as const;

export function Button({ label, onPress, tone = 'primary', icon, disabled = false, busy = false, grow = false, small = false }: Props) {
  const ink = disabled && tone !== 'ghost' ? theme.color.offInk : INK[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[tone],
        small ? styles.small : null,
        grow ? styles.grow : null,
        pressed ? styles.pressed : null,
        disabled ? (tone === 'ghost' ? styles.faded : styles.off) : null,
      ]}
    >
      {busy ? <ActivityIndicator color={ink} /> : icon ? <Icon name={icon} size={22} color={ink} /> : null}
      <View style={styles.labelBox}>
        <Txt variant="button" center style={{ color: ink }}>
          {label}
        </Txt>
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  base: { minHeight: 56, borderRadius: theme.pill, paddingHorizontal: 24, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  small: { minHeight: theme.touch, paddingVertical: 12 },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 110, paddingHorizontal: 12 },
  labelBox: { flexShrink: 1 },
  primary: { backgroundColor: theme.color.violet },
  secondary: { backgroundColor: theme.color.lilac },
  ghost: { backgroundColor: 'transparent', minHeight: theme.touch, paddingVertical: 12 },
  ink: { backgroundColor: theme.color.ink },
  light: { backgroundColor: theme.color.card },
  pressed: { opacity: 0.82 },
  off: { backgroundColor: theme.color.off },
  faded: { opacity: 0.6 },
});
