import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { face } from '../lib/face';
import { theme } from '../lib/theme';
import { Txt } from './Txt';

interface Props extends Omit<TextInputProps, 'style'> {
  label: string;
  hint?: string;
  /** Texto del catálogo que pide completar o corregir. */
  flag?: string | undefined;
  /** Alto mínimo del campo de varios renglones. */
  tall?: number;
}

export function Field({ label, hint, flag, multiline = false, tall = 132, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.root}>
      <Txt variant="label">{label}</Txt>
      <TextInput
        {...rest}
        multiline={multiline}
        accessibilityLabel={flag === undefined ? label : `${label}. ${flag}`}
        placeholderTextColor={theme.color.soft}
        selectionColor={theme.color.violet}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, face(400), multiline ? [styles.multiline, { minHeight: tall }] : null, flag === undefined ? null : styles.flagged, focused ? styles.focused : null]}
      />
      {flag === undefined ? null : (
        <Txt variant="small" weight={600} color="warn">
          {flag}
        </Txt>
      )}
      {hint === undefined ? null : (
        <Txt variant="small" color="faint">
          {hint}
        </Txt>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { gap: 8 },
  input: {
    minHeight: 54, borderRadius: theme.radiusSm, borderWidth: 1.5, borderColor: theme.color.line, backgroundColor: theme.color.card,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: theme.color.ink, ...Platform.select({ web: { outlineStyle: 'none' as never }, default: {} }),
  },
  multiline: { textAlignVertical: 'top', lineHeight: 22 },
  flagged: { borderColor: theme.color.warnLine, backgroundColor: theme.color.warnBg },
  focused: { borderColor: theme.color.violet },
});
