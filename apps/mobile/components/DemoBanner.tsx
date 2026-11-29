import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Txt } from './Txt';

export function DemoBanner() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: top + 4 }]}>
      <Txt variant="small" center color="onBrand" maxFontSizeMultiplier={1.6}>
        {t('MSG_DEMO_BANNER')}
      </Txt>
    </View>
  );
}
const styles = StyleSheet.create({ bar: { backgroundColor: theme.color.brandDeep, paddingBottom: 5, paddingHorizontal: 16 } });
