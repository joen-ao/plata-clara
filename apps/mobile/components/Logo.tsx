import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Txt } from './Txt';

/** Marca propia: una moneda que se aclara. */
export function LogoMark({ size = 34, light = false }: { size?: number; light?: boolean }) {
  const ring = light ? theme.color.onBrand : theme.color.brand;
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <View style={{ position: 'absolute', width: size * 0.74, height: size * 0.74, borderRadius: size, backgroundColor: theme.color.mango, bottom: 0, left: 0 }} />
      <View style={{ position: 'absolute', width: size * 0.74, height: size * 0.74, borderRadius: size, borderWidth: size * 0.09, borderColor: ring, top: 0, right: 0 }} />
    </View>
  );
}

/** `onLongPress` solo existe en modo demo; dos segundos para que no se abra por accidente. */
export function Logo({ onLongPress }: { onLongPress?: (() => void) | undefined }) {
  return (
    <Pressable accessible accessibilityLabel={t('UI_APP_NAME')} delayLongPress={2000} {...(onLongPress ? { onLongPress } : {})} style={styles.row}>
      <LogoMark />
      <Txt variant="heading" accessibilityRole="none">
        {t('UI_APP_NAME')}
      </Txt>
    </Pressable>
  );
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: theme.touch, alignSelf: 'flex-start' } });
