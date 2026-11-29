import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Txt } from './Txt';

interface Props<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  flag?: string | undefined;
  /** Con un valor ya leído muestra solo ese y un botón para cambiarlo. */
  compact?: boolean;
}

export function Choice<T extends string>({ label, options, value, onChange, flag, compact = false }: Props<T>) {
  const [open, setOpen] = useState(!compact || value === null);
  const current = options.find((o) => o.value === value);
  if (!open && current && flag === undefined)
    return (
      <View style={styles.root}>
        <Txt variant="label">{label}</Txt>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${current.label}. ${t('UI_CHANGE')}`}
          onPress={() => setOpen(true)}
          style={({ pressed }) => [styles.closed, pressed ? styles.pressed : null]}
        >
          <Txt style={styles.flex}>{current.label}</Txt>
          <Txt variant="label" color="brand">
            {t('UI_CHANGE')}
          </Txt>
        </Pressable>
      </View>
    );
  return (
    <View style={styles.root} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Txt variant="label">{label}</Txt>
      <View style={styles.row}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityState={{ checked: on }}
              aria-checked={on}
              onPress={() => {
                onChange(o.value);
                if (compact) setOpen(false);
              }}
              style={({ pressed }) => [styles.chip, on ? styles.on : null, pressed ? styles.pressed : null]}
            >
              <Txt variant="strong" style={{ color: on ? theme.color.onBrand : theme.color.ink }}>
                {o.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      {flag === undefined ? null : (
        <Txt variant="label" color="warn">
          {flag}
        </Txt>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { gap: 8 },
  flex: { flex: 1 },
  closed: { minHeight: theme.touch, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderRadius: theme.radiusSm, borderWidth: 1.5, borderColor: theme.color.line, backgroundColor: theme.color.card },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { maxWidth: '100%', minHeight: theme.touch, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 10, borderRadius: theme.radiusSm, borderWidth: 1.5, borderColor: theme.color.line, backgroundColor: theme.color.card },
  on: { backgroundColor: theme.color.brand, borderColor: theme.color.brand },
  pressed: { opacity: 0.75 },
});
