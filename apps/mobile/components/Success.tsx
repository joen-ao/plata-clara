import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '../lib/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

export function Success({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <View style={styles.box}>
      <View style={styles.outer}>
        <View style={styles.seal}>
          <Icon name="check" size={40} color={theme.color.onBrand} />
        </View>
      </View>
      <Txt variant="title" center accessibilityLiveRegion="polite">
        {text}
      </Txt>
      <View style={styles.extra}>{children}</View>
    </View>
  );
}
const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 20, paddingVertical: 48 },
  outer: { width: 124, height: 124, borderRadius: 62, backgroundColor: theme.color.mint, alignItems: 'center', justifyContent: 'center' },
  extra: { alignItems: 'center' },
  seal: { width: 88, height: 88, borderRadius: 44, backgroundColor: theme.color.brand, alignItems: 'center', justifyContent: 'center' },
});
