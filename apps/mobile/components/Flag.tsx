import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Polygon, Rect } from 'react-native-svg';
import { useSvgId } from './Night';

type Country = 'CO' | 'VE';

const star = (x: number, y: number, r: number): string =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 === 0 ? r : r * 0.42;
    return `${(x + d * Math.cos(a)).toFixed(2)},${(y + d * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

/** Arco de ocho estrellas sobre la franja azul: sin él se confunde con la de Colombia. */
const STARS = Array.from({ length: 8 }, (_, i) => {
  const a = ((155 - (130 / 7) * i) * Math.PI) / 180;
  return star(24 + 15 * Math.cos(a), 36.5 - 15.5 * Math.sin(a), 2.5);
});

/** Bandera redonda en una cuadrícula de 48. Colombia 2:1:1; Venezuela en tercios con estrellas. */
export const flagShapes = (country: Country, size: number, id: string): ReactNode => (
  <G transform={`scale(${size / 48})`} stroke="none">
    <Defs>
      <ClipPath id={id}>
        <Circle cx={24} cy={24} r={24} />
      </ClipPath>
    </Defs>
    <G clipPath={`url(#${id})`}>
      {country === 'CO' ? (
        <>
          <Rect width={48} height={24} fill="#FFD100" />
          <Rect y={24} width={48} height={12} fill="#003893" />
          <Rect y={36} width={48} height={12} fill="#CE1126" />
        </>
      ) : (
        <>
          <Rect width={48} height={16} fill="#FFCC00" />
          <Rect y={16} width={48} height={16} fill="#00247D" />
          <Rect y={32} width={48} height={16} fill="#CF142B" />
          {STARS.map((points) => (
            <Polygon key={points} points={points} fill="#FFFFFF" />
          ))}
        </>
      )}
    </G>
  </G>
);

/** Decorativa: el país ya está dicho en el texto. */
export function Flag({ country, size = 48 }: { country: Country; size?: number }) {
  const id = useSvgId();
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {flagShapes(country, size, id)}
      </Svg>
    </View>
  );
}
