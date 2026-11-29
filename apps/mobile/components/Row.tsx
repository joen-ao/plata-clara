import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

interface Props {
  icon: IconName;
  title: string;
  subtitle?: string;
  end?: ReactNode;
  onPress?: () => void;
  big?: boolean;
}

export function Row({ icon, title, subtitle, end, onPress, big = false }: Props) {
  const content = (
    <>
      <View style={[styles.bubble, big ? styles.bubbleBig : null]}>
        <Icon name={icon} size={big ? 26 : 20} color={theme.color.brand} />
      </View>
      <View style={styles.text}>
        <Txt variant="strong">{title}</Txt>
        {subtitle === undefined ? null : (
          <Txt variant="small" color="soft">
            {subtitle}
          </Txt>
        )}
      </View>
      {end ?? (onPress ? <Icon name="next" size={18} color={theme.color.soft} /> : null)}
    </>
  );
  if (!onPress) return <View style={[styles.row, big ? styles.big : null]}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle === undefined ? title : `${title}. ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, big ? styles.big : null, pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  row: { minHeight: theme.touch, flexDirection: 'row', alignItems: 'center', gap: 14 },
  big: { backgroundColor: theme.color.card, borderRadius: theme.radius, padding: 18, boxShadow: theme.shadow },
  bubble: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.color.mint, alignItems: 'center', justifyContent: 'center' },
  bubbleBig: { width: 52, height: 52, borderRadius: 18 },
  text: { flex: 1, gap: 2 },
  pressed: { opacity: 0.75 },
});
