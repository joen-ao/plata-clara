import { StyleSheet, Text, type TextProps } from 'react-native';
import { theme } from '../lib/theme';

type Variant = 'hero' | 'display' | 'title' | 'heading' | 'body' | 'strong' | 'small' | 'label';
interface Props extends TextProps {
  variant?: Variant;
  color?: keyof typeof theme.color;
  center?: boolean;
}

/** Texto con escala del sistema activa; los títulos se anuncian como encabezados. */
export function Txt({ variant = 'body', color, center = false, style, ...rest }: Props) {
  const isHeader = variant === 'title' || variant === 'heading';
  return (
    <Text
      {...(isHeader ? { accessibilityRole: 'header' as const } : {})}
      maxFontSizeMultiplier={variant === 'hero' || variant === 'display' ? 1.6 : 2.4}
      {...rest}
      style={[styles.base, styles[variant], color ? { color: theme.color[color] } : null, center ? styles.center : null, style]}
    />
  );
}
const styles = StyleSheet.create({
  base: { color: theme.color.ink },
  center: { textAlign: 'center' },
  hero: { fontFamily: theme.rounded, fontSize: theme.font.hero, lineHeight: 46, fontWeight: '700', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  display: { fontFamily: theme.rounded, fontSize: theme.font.display, lineHeight: 36, fontWeight: '700', letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  title: { fontFamily: theme.rounded, fontSize: theme.font.title, lineHeight: 32, fontWeight: '700', letterSpacing: -0.3 },
  heading: { fontFamily: theme.rounded, fontSize: theme.font.heading, lineHeight: 26, fontWeight: '700' },
  body: { fontSize: theme.font.body, lineHeight: 25 },
  strong: { fontSize: theme.font.body, lineHeight: 25, fontWeight: '600' },
  small: { fontSize: theme.font.small, lineHeight: 20 },
  label: { fontSize: theme.font.small, lineHeight: 20, fontWeight: '600' },
});
