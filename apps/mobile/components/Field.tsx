import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { theme } from '../lib/theme';
import { Txt } from './Txt';

interface Props extends Omit<TextInputProps, 'style'> {
  label: string;
  hint?: string;
  /** Texto del catálogo que pide completar o corregir. */
  flag?: string | undefined;
}

export function Field({ label, hint, flag, multiline = false, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.root}>
      <Txt variant="label">{label}</Txt>
      <TextInput
        {...rest}
        multiline={multiline}
        accessibilityLabel={flag === undefined ? label : `${label}. ${flag}`}
        placeholderTextColor={theme.color.soft}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, multiline ? styles.multiline : null, flag === undefined ? null : styles.flagged, focused ? styles.focused : null]}
      />
      {flag === undefined ? null : (
        <Txt variant="label" color="warn">
          {flag}
        </Txt>
      )}
      {hint === undefined ? null : (
        <Txt variant="small" color="soft">
          {hint}
        </Txt>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { gap: 6 },
  input: {
    minHeight: theme.touch, borderRadius: theme.radiusSm, borderWidth: 1.5, borderColor: theme.color.line, backgroundColor: theme.color.card,
    paddingHorizontal: 16, paddingVertical: 13, fontSize: theme.font.body, color: theme.color.ink, ...Platform.select({ web: { outlineStyle: 'none' as never }, default: {} }),
  },
  multiline: { minHeight: 132, textAlignVertical: 'top' },
  flagged: { borderColor: theme.color.mangoDeep, backgroundColor: theme.color.warnBg },
  focused: { borderColor: theme.color.brand },
});
