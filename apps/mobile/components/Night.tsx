import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, G, RadialGradient, Rect, Stop } from 'react-native-svg';
import { theme } from '../lib/theme';

/** Los degradados comparten espacio de nombres en web: cada panel usa el suyo. */
export const useSvgId = (): string => `p${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

const SHAPE = {
  panel: { y: 122, rx: 1.2, ry: 0.9, stops: ['34%', '66%'] },
  tall: { y: 118, rx: 1.3, ry: 0.8, stops: ['30%', '62%'] },
} as const;

/** Noche con brillo violeta desde abajo. Es SVG quieto: nada se anima ni se desenfoca. */
export function NightGlow({ shape = 'panel' }: { shape?: keyof typeof SHAPE }) {
  const id = useSvgId();
  const { y, rx, ry, stops } = SHAPE[shape];
  return (
    <View style={styles.fill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={id} gradientUnits="userSpaceOnUse" cx={0} cy={0} fx={0} fy={0} r={100}>
            <Stop offset="0%" stopColor={theme.color.glow} />
            <Stop offset={stops[0]} stopColor={theme.color.violet} />
            <Stop offset={stops[1]} stopColor={theme.color.nightMid} />
            <Stop offset="100%" stopColor={theme.color.night} />
          </RadialGradient>
        </Defs>
        <G transform={`translate(50 ${y}) scale(${rx} ${ry})`}>
          <Rect x={-100} y={-200} width={200} height={300} fill={`url(#${id})`} />
        </G>
      </Svg>
    </View>
  );
}

interface Props {
  children?: ReactNode;
  /** Dibujo decorativo, detrás del texto. */
  art?: ReactNode;
  shape?: keyof typeof SHAPE;
  style?: StyleProp<ViewStyle>;
}

export function Night({ children, art, shape = 'panel', style }: Props) {
  return (
    <View style={[styles.panel, style]}>
      <NightGlow shape={shape} />
      {art}
      {children}
    </View>
  );
}
const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, pointerEvents: 'none' },
  panel: { borderRadius: theme.radius, overflow: 'hidden', backgroundColor: theme.color.night, paddingVertical: 24, paddingHorizontal: 22, gap: 12 },
});
