import { renderReceived, type mobile, type RenderedMessage } from '@plata-clara/core';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { z } from 'zod';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { CheckArt } from './Art';
import { Night } from './Night';
import { Txt } from './Txt';

type VerdictKind = z.infer<typeof mobile.VerifyRes>['verdict'];
const LOOK = {
  not_belo: { bg: theme.color.alert, ink: theme.color.onNight, soft: theme.color.onAlert },
  modified: { bg: theme.color.amber, ink: theme.color.amberInk, soft: theme.color.amberInk },
} as const;

function Mark({ kind, color }: { kind: keyof typeof LOOK; color: string }) {
  return (
    <View style={styles.mark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={52} height={52} viewBox="0 0 52 52" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
        {kind === 'not_belo' ? <Circle cx={26} cy={26} r={23} /> : null}
        <Path d={kind === 'not_belo' ? 'm18 18 16 16M34 18 18 34' : 'M26 6 48 46H4zM26 20v12M26 39v.2'} />
      </Svg>
    </View>
  );
}

/** Lo decide el registro de avisos. No recibe nada que venga de la IA. */
export function Verdict({ verdict, message }: { verdict: VerdictKind; message: RenderedMessage }) {
  if (verdict === 'genuine')
    return (
      <View accessible accessibilityRole="alert" accessibilityLiveRegion="assertive">
        <Night shape="tall" art={<CheckArt top={8} />} style={styles.genuine}>
          <Txt variant="title" accessibilityRole="text" color="onNight">
            {renderReceived(message)}
          </Txt>
          <Txt variant="label" weight={400} color="onNightSoft">
            {t('UI_VERIFY_SOURCE')}
          </Txt>
        </Night>
      </View>
    );
  const look = LOOK[verdict];
  return (
    <View style={[styles.box, { backgroundColor: look.bg }]} accessible accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <Mark kind={verdict} color={look.ink} />
      <Txt variant="lead" accessibilityRole="text" style={{ color: look.ink }}>
        {renderReceived(message)}
      </Txt>
      <Txt variant="label" weight={400} style={{ color: look.soft }}>
        {t('UI_VERIFY_SOURCE')}
      </Txt>
    </View>
  );
}
const styles = StyleSheet.create({
  box: { borderRadius: theme.radius, paddingVertical: 24, paddingHorizontal: 22, gap: 14 },
  mark: { width: 52, height: 52 },
  genuine: { minHeight: 420, paddingTop: 250, paddingBottom: 28, paddingHorizontal: 24, justifyContent: 'flex-end' },
});
