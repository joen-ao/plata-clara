import { renderMessage } from '@plata-clara/core';
import { StyleSheet, View } from 'react-native';
import { tOr } from '../lib/t';
import { theme } from '../lib/theme';
import { LogoMark } from './Logo';
import { Txt } from './Txt';

/** Estados genéricos y nada más: aquí no caben montos, enlaces ni datos de una retención. */
export interface FamilyCardProps {
  status: 'on_the_way' | 'sent';
  senderFirstName: string | null;
  date: string;
}

export function FamilyCard({ status, senderFirstName, date }: FamilyCardProps) {
  const dateOnly = renderMessage('UI_DATE', { date });
  // Un nombre con cifras podría leerse como un monto: sale solo la fecha.
  const footer = senderFirstName === null || /\d/.test(senderFirstName) ? dateOnly : tOr('CARD_FOOTER', { sender_first_name: senderFirstName, date }, dateOnly);
  return (
    <View style={styles.card} accessible>
      <View style={styles.sun} />
      <View style={styles.wave} />
      <LogoMark size={52} light />
      <View style={styles.bottom}>
        <Txt variant="hero" color="onBrand" maxFontSizeMultiplier={1}>
          {renderMessage(status === 'sent' ? 'CARD_SENT' : 'CARD_ON_THE_WAY', {}, { channel: 'family_card' })}
        </Txt>
        <Txt variant="strong" color="onDeepSoft" maxFontSizeMultiplier={1}>
          {footer}
        </Txt>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { aspectRatio: 1, width: '100%', backgroundColor: theme.color.brandDeep, borderRadius: 28, padding: 28, justifyContent: 'space-between', overflow: 'hidden' },
  sun: { position: 'absolute', width: '62%', aspectRatio: 1, borderRadius: 999, backgroundColor: theme.color.mango, right: '-16%', top: '-12%' },
  wave: { position: 'absolute', width: '130%', aspectRatio: 1, borderRadius: 999, backgroundColor: theme.color.brandMid, left: '-30%', top: '46%' },
  bottom: { gap: 8 },
});
