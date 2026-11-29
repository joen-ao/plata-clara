import { renderReceived, type mobile, type RenderedMessage } from '@plata-clara/core';
import { StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

type VerdictKind = z.infer<typeof mobile.VerifyRes>['verdict'];
const LOOK = {
  genuine: { icon: 'check', bg: theme.color.brand, ink: theme.color.onBrand, ring: theme.color.onBrand },
  not_belo: { icon: 'cross', bg: theme.color.bad, ink: theme.color.onBrand, ring: theme.color.onBrand },
  modified: { icon: 'warn', bg: theme.color.mango, ink: theme.color.ink, ring: theme.color.ink },
} as const;

/** Lo decide el registro de avisos. No recibe banderas ni nada que venga de la IA. */
export function Verdict({ verdict, message }: { verdict: VerdictKind; message: RenderedMessage }) {
  const look = LOOK[verdict];
  return (
    <View style={[styles.box, { backgroundColor: look.bg }]} accessible accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <View style={[styles.seal, { borderColor: look.ring }]}>
        <Icon name={look.icon} size={30} color={look.ink} />
      </View>
      <Txt variant="heading" accessibilityRole="text" center style={{ color: look.ink }}>
        {renderReceived(message)}
      </Txt>
      <Txt variant="small" center style={{ color: look.ink }}>
        {t('UI_VERIFY_SOURCE')}
      </Txt>
    </View>
  );
}
const styles = StyleSheet.create({
  box: { borderRadius: theme.radius, paddingVertical: 28, paddingHorizontal: 22, gap: 14, alignItems: 'center' },
  seal: { width: 68, height: 68, borderRadius: 34, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});
