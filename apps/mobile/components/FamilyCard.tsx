import { renderMessage } from '@plata-clara/core';
import { StyleSheet, View } from 'react-native';
import { useRoom } from '../lib/room';
import { splitLast } from '../lib/text';
import { tOr } from '../lib/t';
import { theme } from '../lib/theme';
import { RouteArt } from './Art';
import { Night } from './Night';
import { Italic, Txt } from './Txt';

/** Estados genéricos y nada más: aquí no caben montos, enlaces ni datos de una retención. */
export interface FamilyCardProps {
  status: 'on_the_way' | 'sent';
  senderFirstName: string | null;
  date: string;
}

export function FamilyCard({ status, senderFirstName, date }: FamilyCardProps) {
  const { room } = useRoom();
  const dateOnly = renderMessage('UI_DATE', { date });
  // Un nombre con cifras podría leerse como un monto: sale solo la fecha.
  const footer = senderFirstName === null || /\d/.test(senderFirstName) ? dateOnly : tOr('CARD_FOOTER', { sender_first_name: senderFirstName, date }, dateOnly);
  const [head, last] = splitLast(renderMessage(status === 'sent' ? 'CARD_SENT' : 'CARD_ON_THE_WAY', {}, { channel: 'family_card' }));
  const size = Math.min(46, Math.round((46 * room) / 350));
  return (
    <View accessible>
      <Night shape="tall" art={<RouteArt />} style={styles.card}>
        <Txt variant="hero" color="onNight" maxFontSizeMultiplier={1} style={{ fontSize: size, lineHeight: size + 2, letterSpacing: -0.05 * size }}>
          {head}
          <Italic>{last}</Italic>
        </Txt>
        <Txt variant="button" weight={400} color="onNightSoft" maxFontSizeMultiplier={1}>
          {footer}
        </Txt>
      </Night>
    </View>
  );
}
const styles = StyleSheet.create({ card: { height: 400, paddingHorizontal: 26, paddingVertical: 26, gap: 10, justifyContent: 'flex-end', borderRadius: theme.radius } });
