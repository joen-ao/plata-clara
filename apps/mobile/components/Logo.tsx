import { Pressable, StyleSheet } from 'react-native';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Txt } from './Txt';

/** `onLongPress` solo existe en modo demo; dos segundos para que no se abra por accidente. */
export function Logo({ onLongPress }: { onLongPress?: (() => void) | undefined }) {
  return (
    <Pressable accessible accessibilityLabel={t('UI_APP_NAME')} delayLongPress={2000} hitSlop={8} {...(onLongPress ? { onLongPress } : {})} style={styles.pill}>
      <Txt variant="small" weight={600} color="violet" maxFontSizeMultiplier={1.6}>
        {t('UI_APP_NAME')}
      </Txt>
    </Pressable>
  );
}
const styles = StyleSheet.create({ pill: { backgroundColor: theme.color.card, borderRadius: theme.pill, paddingVertical: 10, paddingHorizontal: 16 } });
