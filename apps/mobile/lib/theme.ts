import { Platform } from 'react-native';

/** Verde hondo para confiar, mango para lo que pide atención. Todos los pares texto/fondo pasan AA. */
export const theme = {
  color: {
    bg: '#F2F4EE', card: '#FFFFFF', ink: '#12261F', soft: '#50605A', line: '#DCE2D8', track: '#E7EBE3',
    brand: '#0B6B4F', brandDeep: '#0A3F33', brandMid: '#14594A', onBrand: '#FFFFFF', onDeepSoft: '#BFD9CE',
    mint: '#DDF1E5', mintLine: '#B8DFC9',
    mango: '#F5B041', mangoDeep: '#C47F12',
    warn: '#8A4B08', warnBg: '#FFF1D6', warnLine: '#F2D79E',
    bad: '#9B1F1F', badBg: '#FDEBE9', badLine: '#F2C6C2',
  },
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: 20,
  radiusSm: 14,
  font: { hero: 40, display: 30, title: 26, heading: 20, body: 17, small: 14 },
  touch: 52,
  maxWidth: 520,
  shadow: '0px 1px 2px rgba(10,63,51,0.06), 0px 8px 24px rgba(10,63,51,0.06)',
  /** Redondeada del sistema: cercana y sin descargar nada (la demo corre sin red). */
  rounded: Platform.select({ ios: 'ui-rounded', android: 'sans-serif-medium', default: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif' }),
} as const;
