import { View, type DimensionValue, type ViewStyle } from 'react-native';

export type IconName =
  | 'home' | 'folder' | 'seal' | 'coin' | 'back' | 'next' | 'check' | 'cross' | 'plus' | 'mic' | 'stop' | 'camera' | 'image'
  | 'doc' | 'person' | 'bag' | 'briefcase' | 'send' | 'jar' | 'warn' | 'clock' | 'paste';

interface Props {
  name: IconName;
  size?: number;
  color: string;
}
type Box = { x?: number; y?: number; w: number; h: number; r?: number; rot?: number; fill?: boolean; sides?: string };

/** Cuadrícula de 24. Trazos con vistas: sin fuentes de íconos ni recursos externos. */
const SHAPES: Record<IconName, readonly Box[]> = {
  home: [{ x: 5.5, y: 4.5, w: 13, h: 13, r: 2, rot: 45, sides: 'tl' }, { x: 5.5, y: 11, w: 13, h: 10, r: 2, sides: 'lrb' }],
  folder: [{ x: 3, y: 7, w: 18, h: 13, r: 3 }, { x: 3, y: 4, w: 9, h: 6, r: 2.5, sides: 'tlr' }],
  seal: [{ x: 2.5, y: 2.5, w: 19, h: 19, r: 10 }, { x: 9.2, y: 6.4, w: 5.5, h: 9.5, rot: 42, sides: 'rb' }],
  coin: [{ x: 2, y: 5, w: 14, h: 14, r: 7 }, { x: 10, y: 5, w: 12, h: 14, r: 7, sides: 'trb' }],
  back: [{ x: 8.5, y: 7, w: 10, h: 10, rot: 45, sides: 'lb' }],
  next: [{ x: 5.5, y: 7, w: 10, h: 10, rot: 45, sides: 'tr' }],
  check: [{ x: 8.5, y: 3.5, w: 7, h: 13, rot: 42, sides: 'rb' }],
  cross: [{ x: 3, y: 11, w: 18, h: 2, r: 1, rot: 45, fill: true }, { x: 3, y: 11, w: 18, h: 2, r: 1, rot: -45, fill: true }],
  plus: [{ x: 4, y: 11, w: 16, h: 2, r: 1, fill: true }, { x: 11, y: 4, w: 2, h: 16, r: 1, fill: true }],
  mic: [{ x: 8.5, y: 2, w: 7, h: 12, r: 4 }, { x: 5, y: 9, w: 14, h: 9, r: 7, sides: 'lrb' }, { x: 11, y: 18, w: 2, h: 4, fill: true }],
  stop: [{ x: 6, y: 6, w: 12, h: 12, r: 3, fill: true }],
  camera: [{ x: 2.5, y: 7, w: 19, h: 13, r: 3.5 }, { x: 8.5, y: 4, w: 7, h: 4, r: 1.5, sides: 'tlr' }, { x: 8, y: 9.5, w: 8, h: 8, r: 4 }],
  image: [{ x: 2.5, y: 4, w: 19, h: 16, r: 3.5 }, { x: 6, y: 7.5, w: 3.6, h: 3.6, r: 2, fill: true }, { x: 11, y: 12, w: 8, h: 8, r: 1, rot: 45, sides: 'tl' }],
  doc: [{ x: 5, y: 2.5, w: 14, h: 19, r: 3 }, { x: 8.5, y: 8, w: 7, h: 1.8, r: 1, fill: true }, { x: 8.5, y: 12, w: 7, h: 1.8, r: 1, fill: true }, { x: 8.5, y: 16, w: 4, h: 1.8, r: 1, fill: true }],
  person: [{ x: 8, y: 3, w: 8, h: 8, r: 4 }, { x: 4, y: 13.5, w: 16, h: 14, r: 8, sides: 'tlr' }],
  bag: [{ x: 4, y: 8, w: 16, h: 13, r: 3 }, { x: 8, y: 3, w: 8, h: 9, r: 4, sides: 'tlr' }],
  briefcase: [{ x: 2.5, y: 8, w: 19, h: 12, r: 3 }, { x: 8, y: 4, w: 8, h: 5, r: 2, sides: 'tlr' }, { x: 3, y: 13, w: 18, h: 1.8, fill: true }],
  send: [{ x: 4, y: 11, w: 15, h: 2, r: 1, fill: true }, { x: 9, y: 7, w: 10, h: 10, rot: 45, sides: 'tr' }],
  jar: [{ x: 4, y: 7, w: 16, h: 14, r: 5 }, { x: 6, y: 3, w: 12, h: 2.2, r: 1, fill: true }, { x: 9, y: 11, w: 6, h: 2, r: 1, fill: true }],
  warn: [{ x: 10.6, y: 4, w: 2.8, h: 10, r: 1.4, fill: true }, { x: 10.4, y: 17, w: 3.2, h: 3.2, r: 1.6, fill: true }],
  clock: [{ x: 2.5, y: 2.5, w: 19, h: 19, r: 10 }, { x: 11, y: 6.5, w: 2, h: 6.5, r: 1, fill: true }, { x: 11, y: 11, w: 5.5, h: 2, r: 1, fill: true }],
  paste: [{ x: 5, y: 4.5, w: 14, h: 17, r: 3 }, { x: 8.5, y: 2, w: 7, h: 5, r: 2, fill: true }],
};

/** Decorativo: el texto o la etiqueta accesible siempre va al lado. */
export function Icon({ name, size = 24, color }: Props) {
  const u = size / 24;
  const stroke = 2 * u;
  return (
    <View
      style={{ width: size, height: size, overflow: 'hidden', pointerEvents: 'none' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      {SHAPES[name].map((s, i) => {
        const sides = s.sides ?? 'tlrb';
        const box: ViewStyle = {
          position: 'absolute',
          left: ((s.x ?? 0) * u) as DimensionValue,
          top: ((s.y ?? 0) * u) as DimensionValue,
          width: s.w * u,
          height: s.h * u,
          borderRadius: (s.r ?? 0) * u,
          ...(s.rot === undefined ? {} : { transform: [{ rotate: `${s.rot}deg` }] }),
        };
        const paint: ViewStyle = s.fill
          ? { backgroundColor: color }
          : {
              borderColor: color,
              borderTopWidth: sides.includes('t') ? stroke : 0,
              borderLeftWidth: sides.includes('l') ? stroke : 0,
              borderRightWidth: sides.includes('r') ? stroke : 0,
              borderBottomWidth: sides.includes('b') ? stroke : 0,
            };
        return <View key={i} style={[box, paint]} />;
      })}
    </View>
  );
}
