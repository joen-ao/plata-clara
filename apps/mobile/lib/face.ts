import { Platform, type TextStyle } from 'react-native';

export type Weight = 400 | 500 | 600 | 700;
type FaceName = Weight | 'italic';

/** Cada peso es una familia propia: así se ve igual en iOS, Android y web. */
export const FACES: Record<FaceName, string> = {
  400: 'Inter_400Regular',
  500: 'Inter_500Medium',
  600: 'Inter_600SemiBold',
  700: 'Inter_700Bold',
  italic: 'Inter_600SemiBold_Italic',
};
const SYSTEM: Record<FaceName, TextStyle> = {
  400: { fontWeight: '400' },
  500: { fontWeight: '500' },
  600: { fontWeight: '600' },
  700: { fontWeight: '700' },
  italic: { fontWeight: '600', fontStyle: 'italic' },
};
// En web, si falta la familia el navegador caería en una con serifa.
const INTER = Object.fromEntries(
  Object.entries(FACES).map(([k, name]) => [k, { fontFamily: Platform.OS === 'web' ? `${name}, system-ui, sans-serif` : name }]),
) as Record<FaceName, TextStyle>;

let inter = true;
/** Lo llama la carga de fuentes antes de pintar la primera pantalla. */
export const setInter = (loaded: boolean): void => {
  inter = loaded;
};
export const face = (name: FaceName): TextStyle => (inter ? INTER : SYSTEM)[name];
