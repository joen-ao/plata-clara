import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { theme } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

type Tone = 'primary' | 'secondary' | 'ghost' | 'mango';
interface Props {
  label: string;
  onPress: () => void;
  tone?: Tone;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
}

export function Button({ label, onPress, tone = 'primary', icon, disabled = false, busy = false }: Props) {
  const ink = tone === 'primary' ? theme.color.onBrand : tone === 'mango' ? theme.color.ink : theme.color.brand;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles[tone], pressed ? styles.pressed : null, disabled ? styles.disabled : null]}
    >
      {busy ? <ActivityIndicator color={ink} /> : icon ? <Icon name={icon} size={20} color={ink} /> : null}
      <View style={styles.labelBox}>
        <Txt variant="strong" center style={{ color: ink }}>
          {label}
        </Txt>
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  base: { minHeight: theme.touch, borderRadius: 18, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  labelBox: { flexShrink: 1 },
  primary: { backgroundColor: theme.color.brand },
  mango: { backgroundColor: theme.color.mango },
  secondary: { backgroundColor: theme.color.mint },
  ghost: { backgroundColor: 'transparent' },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.45 },
});
