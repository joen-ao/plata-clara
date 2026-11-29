import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { face } from '../lib/face';
import { money } from '../lib/labels';
import { useRoom } from '../lib/room';
import { AMOUNT_SCALE, fitSize, textWidth } from '../lib/text';
import { theme } from '../lib/theme';
import { Card } from './Card';
import { Txt } from './Txt';

interface Props {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  flag: string | undefined;
}
const BIG = 72;
/** El signo sale del mismo formato del catálogo. */
const SIGN = money({ value: 0, currency: 'USD' }).replace(/[\d.,\s]/g, '');

/** Monto grande y centrado: el número manda. */
export function AmountField({ label, value, onChangeText, flag }: Props) {
  const { room, scale } = useRoom();
  const k = Math.min(scale, AMOUNT_SCALE);
  const shown = value === '' ? '0' : value;
  const space = room - 40 - 64 * k - 16;
  const size = fitSize(shown, BIG, space, scale);
  return (
    <Card style={styles.card}>
      <Txt weight={500} center color="soft">
        {label}
      </Txt>
      <View style={styles.line}>
        <Txt variant="title" maxFontSizeMultiplier={AMOUNT_SCALE} style={[styles.sign, { paddingTop: Math.max(0, (size - 30) * 0.57) }]}>
          {SIGN}
        </Txt>
        <View>
          {/* El cero de muestra se dibuja aparte: el placeholder nativo de iOS sale cortado a este tamaño. */}
          {value === '' ? (
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={styles.ghost}>
              <Txt maxFontSizeMultiplier={AMOUNT_SCALE} style={[face(700), { color: theme.color.off, fontSize: size, lineHeight: size * 1.11, letterSpacing: -0.05 * size }]}>
                {shown}
              </Txt>
            </View>
          ) : null}
          <TextInput
            value={value}
            onChangeText={onChangeText}
            inputMode="decimal"
            maxLength={10}
            autoFocus
            accessibilityLabel={flag === undefined ? label : `${label}. ${flag}`}
            selectionColor={theme.color.violet}
            maxFontSizeMultiplier={AMOUNT_SCALE}
            style={[styles.input, face(700), { fontSize: size, letterSpacing: -0.05 * size, width: Math.min(space + 16, textWidth(shown, size * k) + 14) }]}
          />
        </View>
      </View>
      {flag === undefined ? null : (
        <Txt variant="label" center color="warn" accessibilityLiveRegion="polite">
          {flag}
        </Txt>
      )}
    </Card>
  );
}
const styles = StyleSheet.create({
  card: { gap: 6, paddingVertical: 34, alignItems: 'center' },
  line: { minHeight: 80, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  ghost: { position: 'absolute', top: 0, bottom: 0, left: 0, justifyContent: 'center' },
  sign: { letterSpacing: -1.2 },
  input: { color: theme.color.violet, padding: 0, minHeight: 80, ...Platform.select({ web: { outlineStyle: 'none' as never }, default: {} }) },
});
