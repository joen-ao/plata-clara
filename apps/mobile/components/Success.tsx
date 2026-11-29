import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '../lib/theme';
import { CheckArt, CountriesArt, SentDocArt } from './Art';
import { Night } from './Night';
import { Txt } from './Txt';

const LOOK = {
  check: { art: <CheckArt top={24} />, min: 470, top: 260, center: true, size: 30 },
  document: { art: <SentDocArt />, min: 410, top: 252, center: false, size: 30 },
  countries: { art: <CountriesArt />, min: 470, top: 310, center: false, size: 38 },
} as const;

export function Success({ text, look = 'check', children }: { text: string; look?: keyof typeof LOOK; children?: ReactNode }) {
  const { art, min, top, center, size } = LOOK[look];
  return (
    <Night shape="tall" art={art} style={[styles.box, { minHeight: min, paddingTop: top }, center ? styles.center : null]}>
      <Txt variant="title" center={center} color="onNight" accessibilityLiveRegion="polite" style={size === 30 ? null : { fontSize: size, lineHeight: size + 3, letterSpacing: -0.045 * size }}>
        {text}
      </Txt>
      {children === undefined ? null : <View style={styles.extra}>{children}</View>}
    </Night>
  );
}
const styles = StyleSheet.create({
  box: { justifyContent: 'flex-end', gap: 16, paddingBottom: 30, paddingHorizontal: theme.space.lg },
  center: { alignItems: 'center' },
  extra: { alignItems: 'center' },
});
