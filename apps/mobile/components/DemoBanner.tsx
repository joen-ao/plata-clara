import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Txt } from './Txt';

export function DemoBanner() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: top > 0 ? top + 4 : 8 }]}>
      <Txt variant="small" weight={500} center color="onNight" maxFontSizeMultiplier={1.6}>
        {t('MSG_DEMO_BANNER')}
      </Txt>
    </View>
  );
}
const styles = StyleSheet.create({ bar: { backgroundColor: theme.color.night, paddingBottom: 8, paddingHorizontal: 16 } });
