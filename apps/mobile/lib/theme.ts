/** Violeta para actuar, noche para lo que importa; la menta solo va sobre noche. Todos los pares texto/fondo pasan AA. */
export const theme = {
  color: {
    bg: '#FAFAFA', card: '#FFFFFF', ink: '#000000', soft: '#55555E', faint: '#5F5F68',
    line: '#DCD8E4', track: '#E6E2EC', quote: '#F4F2F8', option: '#F6F5F8',
    violet: '#5D18D1', violetDeep: '#4310A0', violetInk: '#2E0A73', lilac: '#F1EAFD',
    off: '#D9CBF3', offInk: '#4A3B63',
    night: '#05001F', nightMid: '#1C0559', glow: '#8B3BF0', mint: '#00FFB0', onNight: '#FFFFFF', onNightSoft: '#E4DAFA',
    alert: '#B3122D', onAlert: '#FFE3E7',
    warn: '#6B4300', warnBg: '#FFF1D6', warnLine: '#C98A1B', amber: '#FFD98A', amberInk: '#3D2600',
    neutral: '#EAE8EE', neutralInk: '#2B2833',
  },
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: 24,
  radiusSm: 18,
  pill: 100,
  touch: 52,
  gutter: 20,
  maxWidth: 520,
  /** Alto de la barra flotante y su distancia mínima al borde. */
  tabBar: { height: 68, side: 16, bottom: 20 },
  shadow: '0px 8px 30px rgba(5,0,31,0.12)',
} as const;
