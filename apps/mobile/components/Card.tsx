import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '../lib/theme';

export type CardTone = 'plain' | 'lilac' | 'warn';

export function Card({ children, tone = 'plain', style }: { children: ReactNode; tone?: CardTone; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.base, styles[tone], style]}>{children}</View>;
}

/** Lo que cierra la pantalla: baja hasta el fondo cuando sobra espacio. */
export function End({ children }: { children: ReactNode }) {
  return <View style={styles.end}>{children}</View>;
}
const styles = StyleSheet.create({
  base: { borderRadius: theme.radius, padding: 20, gap: 14 },
  plain: { backgroundColor: theme.color.card },
  lilac: { backgroundColor: theme.color.lilac },
  warn: { backgroundColor: theme.color.warnBg },
  end: { marginTop: 'auto', gap: 10 },
});
