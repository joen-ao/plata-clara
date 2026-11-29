import { StyleSheet, View } from 'react-native';
import { useRoom } from '../lib/room';
import { fitSize, glue } from '../lib/text';
import { theme } from '../lib/theme';
import { Amount } from './Amount';
import { Flag } from './Flag';
import { Txt } from './Txt';

interface Props {
  country: 'CO' | 'VE';
  label: string;
  value: string;
  color?: 'ink' | 'violet';
}

/** Bandera, etiqueta y monto. En pantallas angostas la etiqueta sube para que el monto quepa. */
export function MoneyPill({ country, label, value, color = 'ink' }: Props) {
  const { room, scale } = useRoom();
  const inner = room - 36 - 8 - 48 - 14 - 20;
  const beside = inner - 60;
  const stacked = fitSize(glue(value), 22, beside, scale) < 20;
  return (
    <View style={styles.pill}>
      <Flag country={country} />
      <View style={[styles.texts, stacked ? styles.stacked : null]}>
        <Txt variant="small" color="faint" style={stacked ? null : styles.label}>
          {label}
        </Txt>
        <Amount value={value} max={22} room={stacked ? inner : beside} color={color} />
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  pill: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, paddingLeft: 8, paddingRight: 20, borderRadius: theme.pill, backgroundColor: theme.color.card },
  texts: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  label: { flexShrink: 1 },
});
