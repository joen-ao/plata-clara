import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '../lib/theme';

export type CardTone = 'plain' | 'deep' | 'mint' | 'warn' | 'bad';

export function Card({ children, tone = 'plain', style }: { children: ReactNode; tone?: CardTone; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.base, styles[tone], style]}>{children}</View>;
}
const styles = StyleSheet.create({
  base: { borderRadius: theme.radius, padding: 20, gap: 12, overflow: 'hidden' },
  plain: { backgroundColor: theme.color.card, boxShadow: theme.shadow },
  deep: { backgroundColor: theme.color.brandDeep },
  mint: { backgroundColor: theme.color.mint, borderWidth: 1, borderColor: theme.color.mintLine },
  warn: { backgroundColor: theme.color.warnBg, borderWidth: 1, borderColor: theme.color.warnLine },
  bad: { backgroundColor: theme.color.badBg, borderWidth: 1, borderColor: theme.color.badLine },
});
