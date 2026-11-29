import { useWindowDimensions } from 'react-native';
import { theme } from './theme';

/** Ancho útil de la pantalla, sin márgenes, y la escala de letra de la persona. */
export const useRoom = (): { room: number; scale: number } => {
  const { width, fontScale } = useWindowDimensions();
  return { room: Math.min(width || 390, theme.maxWidth) - theme.gutter * 2, scale: fontScale || 1 };
};
