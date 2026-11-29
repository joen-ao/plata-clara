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
  /** `list` dentro de una tarjeta, `chips` en formularios, `tabs` para dos opciones cortas. */
  look?: 'list' | 'chips' | 'tabs';
  /** Con un valor ya leído muestra solo ese y un botón para cambiarlo. */
  compact?: boolean;
  /** Media columna: sin la palabra "Cambiar" a la vista. */
  half?: boolean;
}

export function Choice<T extends string>({ label, options, value, onChange, flag, look = 'chips', compact = false, half = false }: Props<T>) {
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
          <Txt variant="button" weight={400} style={styles.flex}>
            {current.label}
          </Txt>
          {half ? null : (
            <Txt variant="label" color="violet">
              {t('UI_CHANGE')}
            </Txt>
          )}
        </Pressable>
      </View>
    );
  return (
    <View style={styles.root} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {look === 'tabs' ? null : look === 'list' ? (
        <Txt variant="heading" style={styles.heading}>
          {label}
        </Txt>
      ) : (
        <Txt variant="label">{label}</Txt>
      )}
      <View style={styles[look]}>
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
              style={({ pressed }) => [styles[`${look}Item`], on ? styles[`${look}On`] : null, pressed ? styles.pressed : null]}
            >
              {look === 'list' ? <View style={[styles.radio, on ? styles.radioOn : null]}>{on ? <View style={styles.dot} /> : null}</View> : null}
              <Txt
                variant={look === 'tabs' ? 'label' : 'button'}
                weight={on ? 600 : look === 'chips' || look === 'tabs' ? 500 : 400}
                center={look === 'tabs'}
                color={look === 'tabs' ? 'violetDeep' : on ? (look === 'chips' ? 'onNight' : 'violetDeep') : 'ink'}
                style={styles.shrink}
              >
                {o.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      {flag === undefined ? null : (
        <Txt variant="small" weight={600} color="warn">
          {flag}
        </Txt>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { gap: 8 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  heading: { paddingBottom: 6 },
  closed: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderRadius: theme.radiusSm, borderWidth: 1.5, borderColor: theme.color.line, backgroundColor: theme.color.card },
  pressed: { opacity: 0.8 },
  list: { gap: 8 },
  listItem: { minHeight: theme.touch, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderRadius: theme.radiusSm, backgroundColor: theme.color.option },
  listOn: { backgroundColor: theme.color.lilac },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: '#767680', backgroundColor: theme.color.card, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderWidth: 2, borderColor: theme.color.violet },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.color.violet },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipsItem: { maxWidth: '100%', minHeight: theme.touch, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 10, borderRadius: theme.pill, backgroundColor: theme.color.lilac },
  chipsOn: { backgroundColor: theme.color.violet },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: theme.radius + 4, backgroundColor: theme.color.lilac },
  tabsItem: { flex: 1, minHeight: theme.touch, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, paddingVertical: 8, borderRadius: theme.radius },
  tabsOn: { backgroundColor: theme.color.card },
});
