import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export type IconName =
  | 'home' | 'folder' | 'seal' | 'coins' | 'back' | 'in' | 'out' | 'send' | 'down' | 'check' | 'cross' | 'mic' | 'stop' | 'camera' | 'image'
  | 'doc' | 'file' | 'person' | 'bag' | 'briefcase' | 'jar' | 'warn' | 'clock' | 'paste' | 'offline' | 'link' | 'lock' | 'swap' | 'chat' | 'phone';

interface Props {
  name: IconName;
  size?: number;
  color: string;
  stroke?: number;
}

const ring = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const box = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;

const SHAPES: Record<IconName, readonly [grid: number, d: string]> = {
  home: [24, 'M4 11 12 4l8 7v9h-5v-6H9v6H4z'],
  folder: [24, 'M4 6h6l2 3h8v10H4z'],
  seal: [24, `${ring(12, 12, 8.5)}m4.5 0 2.5 2.5 4.5-5`],
  coins: [24, `${ring(9, 12, 5.5)}${ring(15, 12, 5.5)}`],
  back: [22, 'm13 5-6 6 6 6'],
  in: [22, 'M15 7 7 15M7 8v7h7'],
  out: [22, 'm7 15 8-8M8 7h7v7'],
  send: [22, 'M4 11h14M12 5l6 6-6 6'],
  down: [24, 'M12 4v16M6 14l6 6 6-6'],
  check: [22, 'm4.5 11.5 4.5 4.5 8.5-9.5'],
  cross: [22, 'm6 6 10 10M16 6 6 16'],
  mic: [22, `${box(8, 3, 6, 10, 3)}M5 11a6 6 0 0 0 12 0M11 17v3`],
  stop: [22, box(6, 6, 10, 10, 2)],
  camera: [22, `M3 7h4l2-3h4l2 3h4v11H3z${ring(11, 12, 3.5)}`],
  image: [22, 'M3 4h16v14H3zM3 15l5-5 4 4 3-3 4 4'],
  doc: [22, 'M5 3h8l4 4v12H5zM8 11h6M8 15h6'],
  file: [22, 'M5 3h8l4 4v12H5z'],
  person: [22, `${ring(11, 7, 4)}M4 19c0-4 3-6 7-6s7 2 7 6`],
  bag: [22, 'M4 8h14v11H4zM7.5 8V6.5a3.5 3.5 0 0 1 7 0V8'],
  briefcase: [22, 'M3 8h16v10H3zM8 8V5h6v3M3 12h16'],
  jar: [22, 'M5 9h12v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM7 9V5h8v4M9 14h4'],
  warn: [20, 'M10 3 18 17H2zM10 8v4M10 14.5v.1'],
  clock: [20, `${ring(10, 10, 7.5)}M10 6v4l2.5 2`],
  paste: [22, 'M7 5H5v14h12V5h-2M8 3h6v4H8z'],
  offline: [22, 'M3 9c5-4 11-4 16 0M6 13c3-2.5 7-2.5 10 0M11 17v.1M4 3l14 16'],
  link: [20, 'M8.5 11.5a3.5 3.5 0 0 0 5 0l2.5-2.5a3.5 3.5 0 0 0-5-5l-1 1M11.5 8.5a3.5 3.5 0 0 0-5 0L4 11a3.5 3.5 0 0 0 5 5l1-1'],
  lock: [20, `${box(4, 9, 12, 8, 2)}M7 9V6.5a3 3 0 0 1 6 0V9`],
  swap: [20, 'M4 7h12M13 4l3 3-3 3M16 13H4M7 10l-3 3 3 3'],
  chat: [20, 'M3 4h14v10H9l-4 3v-3H3z'],
  phone: [20, 'M6 3h2l1 4-2 1c1 2 2 3 4 4l1-2 4 1v2c0 2-1 3-3 3C8 15 4 11 4 6c0-2 1-3 2-3z'],
};

/** Decorativo: el texto o la etiqueta accesible siempre va al lado. */
export function Icon({ name, size = 22, color, stroke = 2 }: Props) {
  const [grid, d] = SHAPES[name];
  return (
    <View style={{ width: size, height: size, pointerEvents: 'none' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={size} height={size} viewBox={`0 0 ${grid} ${grid}`} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
        <Path d={d} />
      </Svg>
    </View>
  );
}
