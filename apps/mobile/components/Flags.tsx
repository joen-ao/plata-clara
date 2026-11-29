import { StyleSheet, Text, View } from 'react-native';
import type { ExplainView } from '../lib/explain';
import { segments } from '../lib/highlight';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Card } from './Card';
import { Icon } from './Icon';
import { Txt } from './Txt';

/** Banderas (fijas o de la IA) sobre el texto que pegó la persona. No conoce el veredicto. */
export function Flags({ text, explain }: { text: string; explain: ExplainView }) {
  const spans = explain.flags.flatMap((f) => f.spans);
  return (
    <>
      {explain.flags.length === 0 ? null : (
        <Card>
          <Txt variant="heading">{t('MSG_VERIFY_FLAGS_TITLE')}</Txt>
          <View style={styles.quote}>
            <Txt>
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
          {explain.flags.map((f) => (
            <View key={f.flag_id} style={styles.row}>
              <View style={styles.bubble}>
                <Icon name="warn" size={18} color={theme.color.warn} />
              </View>
              <Txt style={styles.flex}>{t(f.flag_id)}</Txt>
            </View>
          ))}
        </Card>
      )}
      {explain.tips.length === 0 ? null : <Tips ids={explain.tips} />}
    </>
  );
}

export function Tips({ ids }: { ids: ExplainView['tips'] }) {
  return (
    <Card tone="mint">
      <Txt variant="heading">{t('UI_VERIFY_TIPS')}</Txt>
      {ids.map((id) => (
        <View key={id} style={styles.row}>
          <Icon name="check" size={20} color={theme.color.brand} />
          <Txt style={styles.flex}>{t(id)}</Txt>
        </View>
      ))}
    </Card>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  quote: { backgroundColor: theme.color.bg, borderRadius: theme.radiusSm, padding: 14 },
  mark: { backgroundColor: theme.color.mango, color: theme.color.ink, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  bubble: { width: 32, height: 32, borderRadius: 16, backgroundColor: theme.color.warnBg, alignItems: 'center', justifyContent: 'center' },
});
