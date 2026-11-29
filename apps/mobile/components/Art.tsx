import type { ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { theme } from '../lib/theme';
import { flagShapes } from './Flag';
import { useSvgId } from './Night';

const { night, nightMid, violet, mint, onNight } = theme.color;

interface PlaceProps {
  children: ReactNode;
  grid: readonly [w: number, h: number];
  height: number;
  /** Sin ancho ocupa el panel entero y se centra. */
  width?: number;
  top?: number;
  right?: number;
}
/** Dibujos propios y decorativos, siempre detrás del texto. */
function Place({ children, grid, height, width, top = 0, right }: PlaceProps) {
  const box: { width: DimensionValue; left?: number; right?: number } = width === undefined ? { width: '100%', left: 0 } : { width, right: right ?? 0 };
  return (
    <View style={[styles.place, box, { top, height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width="100%" height="100%" viewBox={`0 0 ${grid[0]} ${grid[1]}`} fill="none" stroke={mint}>
        {children}
      </Svg>
    </View>
  );
}

function Orbits({ x, y, tilt, rings }: { x: number; y: number; tilt: number; rings: readonly (readonly [rx: number, ry: number, opacity: number])[] }) {
  return rings.map(([rx, ry, opacity]) => <Ellipse key={rx} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${tilt} ${x} ${y})`} opacity={opacity} />);
}
function Disc({ x, y, r, dx, stroke, fill = violet }: { x: number; y: number; r: number; dx: number; stroke: number; fill?: string }) {
  return (
    <>
      <Circle cx={x + dx} cy={y + dx} r={r} fill={night} strokeWidth={stroke} />
      <Circle cx={x} cy={y} r={r} fill={fill} strokeWidth={stroke} />
    </>
  );
}
function Sheet({ d }: { d: string }) {
  return (
    <>
      <Path d={d} fill={night} strokeWidth={3} strokeLinejoin="round" transform="translate(8 8)" />
      <Path d={d} fill={violet} strokeWidth={3} strokeLinejoin="round" />
    </>
  );
}

/** Moneda del saldo. Queda en la franja de arriba: el monto va siempre debajo. */
export function CoinArt() {
  return (
    <Place grid={[170, 150]} width={136} height={120} top={-18} right={-12}>
      <Orbits x={92} y={70} tilt={-28} rings={[[72, 44, 0.55], [60, 36, 0.8]]} />
      <Disc x={92} y={68} r={30} dx={4} stroke={2.5} />
      <Path d="M92 53v30M100 59c-2-3-5-4-8-4-5 0-8 2-8 6 0 8 16 5 16 13 0 4-3 7-8 7-4 0-7-2-9-5" stroke={onNight} strokeWidth={3} strokeLinecap="round" />
    </Place>
  );
}
export function TwoCoinsArt() {
  return (
    <Place grid={[300, 200]} width={300} height={200} top={14} right={-20}>
      <Orbits x={150} y={96} tilt={-16} rings={[[126, 64, 0.4], [104, 52, 0.7]]} />
      <Disc x={171} y={95} r={46} dx={7} stroke={3} />
      <Disc x={103} y={71} r={34} dx={5} stroke={3} fill={nightMid} />
    </Place>
  );
}
export function CheckArt({ top = 20 }: { top?: number }) {
  return (
    <Place grid={[300, 240]} height={240} top={top}>
      <Orbits x={150} y={122} tilt={-14} rings={[[132, 72, 0.35], [112, 60, 0.6]]} />
      <Disc x={150} y={120} r={60} dx={8} stroke={3} />
      <Path d="m126 121 17 17 31-34" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
    </Place>
  );
}
/** En línea, no de fondo. */
export function SealArt() {
  return (
    <View style={styles.seal} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={72} height={72} viewBox="0 0 72 72" fill="none" stroke={mint}>
        <Disc x={33} y={33} r={30} dx={5} stroke={3} />
        <Path d="m21 34 8 8 16-18" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
export function DocArt() {
  return (
    <Place grid={[350, 220]} height={220}>
      <Orbits x={175} y={110} tilt={-12} rings={[[150, 66, 0.4]]} />
      <G transform="rotate(-8 175 110)">
        <Sheet d="M140 46h52l26 26v92h-78z" />
        <Path d="M192 46v26h26" strokeWidth={3} strokeLinejoin="round" />
        <Path d="M156 96h46M156 114h46M156 132h28" stroke={onNight} strokeWidth={5} strokeLinecap="round" />
      </G>
    </Place>
  );
}
/** La línea de lectura va aparte: puede moverse. */
export function ReadingArt() {
  return (
    <Place grid={[350, 320]} height={320} top={10}>
      <Orbits x={175} y={160} tilt={-12} rings={[[150, 74, 0.35]]} />
      <Sheet d="M116 74h82l36 36v140H116z" />
      <Path d="M140 134h70M140 162h70M140 190h70M140 218h40" stroke="#B79BEB" strokeWidth={6} strokeLinecap="round" />
    </Place>
  );
}
export function FolderArt() {
  return (
    <Place grid={[320, 230]} width={320} height={230} top={14} right={-10}>
      <Orbits x={165} y={112} tilt={-14} rings={[[140, 70, 0.4]]} />
      <Sheet d="M98 74h52l14 18h70v84H98z" />
      <Path d="M148 134h36M166 116v36" stroke={onNight} strokeWidth={6} strokeLinecap="round" />
    </Place>
  );
}
export function SentDocArt() {
  return (
    <Place grid={[330, 230]} width={330} height={230} top={16} right={-10}>
      <Path d="M14 190C70 70 190 30 312 92" strokeWidth={2.5} strokeDasharray="2 10" strokeLinecap="round" />
      <G transform="rotate(-10 190 110)">
        <Sheet d="M146 66h66l30 30v84h-96z" />
        <Path d="m170 126 16 16 30-32" stroke={onNight} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </Place>
  );
}
export function RouteArt() {
  return (
    <Place grid={[340, 260]} width={340} height={260} top={-10} right={-44}>
      <Path d="M20 210C80 60 210 20 320 96" strokeWidth={2.5} strokeDasharray="2 10" strokeLinecap="round" />
      <Path d="M4 224C76 40 220-4 338 88" opacity={0.35} />
      <Disc x={189} y={97} r={46} dx={7} stroke={3} />
      <Path d="M168 97h40M194 82l15 15-15 15" stroke={onNight} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    </Place>
  );
}
export function CountriesArt() {
  const id = useSvgId();
  return (
    <Place grid={[350, 290]} height={290} top={10}>
      <Path d="M70 214C96 90 220 60 280 96" strokeWidth={3} strokeDasharray="2 11" strokeLinecap="round" />
      <Circle cx={74} cy={222} r={34} fill={night} strokeWidth={3} />
      <G transform="translate(38 185)">{flagShapes('CO', 64, `${id}a`)}</G>
      <Circle cx={284} cy={102} r={44} fill={night} strokeWidth={3} />
      <G transform="translate(237 54)">{flagShapes('VE', 84, `${id}b`)}</G>
    </Place>
  );
}
export function MicRingsArt({ strong = false }: { strong?: boolean }) {
  const k = strong ? 1 : 0.7;
  return (
    <Place grid={[350, 240]} height={240}>
      {([[66, 1], [86, 0.57], [108, 0.28]] as const).map(([r, o]) => (
        <Circle key={r} cx={175} cy={100} r={r} opacity={k * o} />
      ))}
    </Place>
  );
}
export function CodeRingsArt() {
  return (
    <Place grid={[350, 160]} height={160}>
      <Ellipse cx={175} cy={84} rx={168} ry={70} opacity={0.45} />
      <Ellipse cx={175} cy={84} rx={190} ry={88} opacity={0.25} />
    </Place>
  );
}
const styles = StyleSheet.create({
  place: { position: 'absolute', pointerEvents: 'none' },
  seal: { width: 72, height: 72 },
});
