import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { face, type Weight } from '../lib/face';
import { glue, glueParts } from '../lib/text';
import { theme } from '../lib/theme';

type Variant = 'hero' | 'page' | 'title' | 'lead' | 'display' | 'heading' | 'row' | 'button' | 'body' | 'strong' | 'small' | 'label' | 'tag';
interface Props extends TextProps {
  variant?: Variant;
  color?: keyof typeof theme.color;
  center?: boolean;
  weight?: Weight;
}

const LOOK: Record<Variant, { weight: Weight; cap: number; style: TextStyle }> = {
  hero: { weight: 700, cap: 1.3, style: { fontSize: 44, lineHeight: 48, letterSpacing: -2.2 } },
  page: { weight: 700, cap: 1.5, style: { fontSize: 34, lineHeight: 38, letterSpacing: -1.53 } },
  title: { weight: 700, cap: 1.6, style: { fontSize: 30, lineHeight: 34, letterSpacing: -1.35 } },
  lead: { weight: 700, cap: 1.6, style: { fontSize: 26, lineHeight: 31, letterSpacing: -1.04 } },
  display: { weight: 700, cap: 1.6, style: { fontSize: 24, lineHeight: 28, letterSpacing: -0.96 } },
  heading: { weight: 700, cap: 2, style: { fontSize: 19, lineHeight: 24, letterSpacing: -0.57 } },
  row: { weight: 600, cap: 2, style: { fontSize: 17, lineHeight: 22, letterSpacing: -0.34 } },
  button: { weight: 600, cap: 2, style: { fontSize: 16, lineHeight: 22 } },
  body: { weight: 400, cap: 2.4, style: { fontSize: 15, lineHeight: 21 } },
  strong: { weight: 600, cap: 2.4, style: { fontSize: 15, lineHeight: 21 } },
  small: { weight: 400, cap: 2.4, style: { fontSize: 13, lineHeight: 18 } },
  label: { weight: 600, cap: 2.4, style: { fontSize: 14, lineHeight: 20 } },
  tag: { weight: 600, cap: 1.6, style: { fontSize: 11, lineHeight: 14, letterSpacing: 0.77, textTransform: 'uppercase' } },
};
const NOWRAP = { whiteSpace: 'nowrap' } as unknown as TextStyle;
const HEADERS: readonly Variant[] = ['page', 'title', 'heading'];

// En el celular bastan espacios duros; en web se conserva el texto tal cual y lo une el estilo.
const keep = (text: string): ReactNode => {
  if (Platform.OS !== 'web') return glue(text);
  const parts = glueParts(text);
  return parts.some((p) => p.keep)
    ? parts.map((p, i) =>
        p.keep ? (
          <Text key={i} style={NOWRAP}>
            {p.part}
          </Text>
        ) : (
          p.part
        ),
      )
    : text;
};
const glued = (node: ReactNode): ReactNode => (typeof node === 'string' ? keep(node) : Array.isArray(node) ? node.map(glued) : node);

/** Texto con escala del sistema activa; los títulos se anuncian como encabezados. */
export function Txt({ variant = 'body', color, center = false, weight, style, children, ...rest }: Props) {
  const look = LOOK[variant];
  return (
    <Text
      {...(HEADERS.includes(variant) ? { accessibilityRole: 'header' as const } : {})}
      maxFontSizeMultiplier={look.cap}
      {...rest}
      style={[styles.base, look.style, face(weight ?? look.weight), color ? { color: theme.color[color] } : null, center ? styles.center : null, style]}
    >
      {glued(children)}
    </Text>
  );
}

/** Trozo en cursiva dentro de un título. */
export function Italic({ children }: { children: string }) {
  return <Text style={face('italic')}>{children}</Text>;
}
const styles = StyleSheet.create({ base: { color: theme.color.ink }, center: { textAlign: 'center' } });
