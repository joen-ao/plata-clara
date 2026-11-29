import { StyleSheet, Text, View } from 'react-native';
import type { ExplainView } from '../lib/explain';
import { segments } from '../lib/highlight';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

const ICON: Record<ExplainView['flags'][number]['flag_id'], IconName> = {
  FLAG_LINK: 'link',
  FLAG_URGENCY: 'clock',
  FLAG_ASKS_CODE: 'lock',
  FLAG_ACCEPT_TRANSFER: 'swap',
  FLAG_THREAT_BLOCK: 'warn',
  FLAG_WHATSAPP: 'chat',
  FLAG_OFF_CHANNEL_CONTACT: 'phone',
};

/** Banderas (fijas o de la IA) sobre el texto que pegó la persona. No conoce el veredicto. */
export function Flags({ text, explain }: { text: string; explain: ExplainView }) {
  const spans = explain.flags.flatMap((f) => f.spans);
  return (
    <>
      {explain.flags.length === 0 ? null : (
        <Card>
          <Txt variant="heading">{t('MSG_VERIFY_FLAGS_TITLE')}</Txt>
          <View style={styles.quote}>
            <Txt style={styles.said}>
              {segments(text, spans).map((s, i) =>
                s.marked ? (
                  <Text key={i} style={styles.mark}>
                    {s.text}
                  </Text>
                ) : (
                  s.text
                ),
              )}
            </Txt>
          </View>
          <View style={styles.list}>
            {explain.flags.map((f) => (
              <View key={f.flag_id} style={styles.row}>
                <Icon name={ICON[f.flag_id]} size={20} color={theme.color.alert} />
                <Txt variant="label" weight={400} style={styles.flex}>
                  {t(f.flag_id)}
                </Txt>
              </View>
            ))}
          </View>
        </Card>
      )}
      {explain.tips.length === 0 ? null : <Tips ids={explain.tips} />}
    </>
  );
}

export function Tips({ ids }: { ids: ExplainView['tips'] }) {
  return (
    <Card tone="lilac">
      <Txt variant="heading" color="violetInk">
        {t('UI_VERIFY_TIPS')}
      </Txt>
      {ids.map((id) => (
        <Txt key={id} color="violetInk">
          {t(id)}
        </Txt>
      ))}
    </Card>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  quote: { backgroundColor: theme.color.quote, borderRadius: theme.radiusSm, paddingVertical: 14, paddingHorizontal: 16 },
  said: { lineHeight: 24 },
  mark: { backgroundColor: theme.color.amber, color: theme.color.ink, borderRadius: 5 },
  list: { gap: 12 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
});
