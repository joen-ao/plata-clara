import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

interface Props {
  icon: IconName;
  title: string;
  subtitle?: string;
  /** A la derecha; si no cabe, baja a su propio renglón. */
  end?: ReactNode;
  onPress?: () => void;
  /** Título corto: deja más sitio a lo de la derecha. */
  short?: boolean;
  look?: 'plain' | 'card' | 'small' | 'square';
}

export function Row({ icon, title, subtitle, end, onPress, short = false, look = 'plain' }: Props) {
  const small = look === 'small';
  const content = (
    <>
      <View style={[styles.main, short ? styles.shortMain : null]}>
        <View style={[styles.bubble, small ? styles.bubbleSmall : null, look === 'square' ? styles.square : null]}>
          <Icon name={icon} size={small ? 20 : 22} color={theme.color.violet} />
        </View>
        <View style={styles.text}>
          {look === 'square' ? (
            <Txt weight={500}>{title}</Txt>
          ) : (
            <Txt variant={small ? 'strong' : 'row'}>{title}</Txt>
          )}
          {subtitle === undefined ? null : (
            <Txt variant={look === 'card' ? 'body' : 'small'} color={look === 'card' ? 'soft' : 'faint'}>
              {subtitle}
            </Txt>
          )}
        </View>
      </View>
      {end === undefined ? null : <View style={styles.end}>{end}</View>}
    </>
  );
  const box = [styles.row, look === 'card' ? styles.card : null];
  if (!onPress) return <View style={box}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle === undefined ? title : `${title}. ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [...box, pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 4 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 14, flexGrow: 1, flexShrink: 1, flexBasis: 164 },
  shortMain: { flexBasis: 134 },
  card: { minHeight: theme.touch, backgroundColor: theme.color.card, borderRadius: theme.radius, padding: 20 },
  bubble: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.color.lilac, alignItems: 'center', justifyContent: 'center' },
  bubbleSmall: { width: 44, height: 44, borderRadius: 22 },
  square: { width: 44, height: 44, borderRadius: 14 },
  text: { flex: 1, gap: 1 },
  end: { marginLeft: 'auto' },
  pressed: { opacity: 0.8 },
});
