import { useRoom } from '../lib/room';
import { AMOUNT_SCALE, fitSize, glue } from '../lib/text';
import type { theme } from '../lib/theme';
import { Txt } from './Txt';

interface Props {
  value: string;
  /** Tamaño de diseño; baja solo si no cabe en `room`. */
  max: number;
  room: number;
  color?: keyof typeof theme.color;
  center?: boolean;
  /** Espacio entre letras, en em. */
  spacing?: number;
}

/** Un monto o un código en un solo renglón, del tamaño que quepa. */
export function Amount({ value, max, room, color = 'ink', center = false, spacing = -0.05 }: Props) {
  const { scale } = useRoom();
  const size = fitSize(glue(value), max, room, scale, spacing);
  return (
    <Txt variant="hero" color={color} center={center} maxFontSizeMultiplier={AMOUNT_SCALE} style={{ fontSize: size, lineHeight: Math.round(size * 1.1), letterSpacing: spacing * size }}>
      {value}
    </Txt>
  );
}
