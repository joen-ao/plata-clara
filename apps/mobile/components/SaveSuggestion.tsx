import { renderReceived, type mobile, type RenderedMessage } from '@plata-clara/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { api } from '../lib/api';
import { hapticSuccess } from '../lib/feedback';
import { useAction } from '../lib/hooks';
import { invalidate } from '../lib/resource';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { SimulatedBadge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { ErrorNote } from './States';
import { Txt } from './Txt';

type Suggestion = z.infer<typeof mobile.SaveSuggestion>;

/** La plata solo se mueve con el toque de la persona. */
export function SaveSuggestionCard({ suggestion }: { suggestion: Suggestion | null }) {
  const action = useAction();
  const [done, setDone] = useState<RenderedMessage | null>(null);
  const answer = (s: Suggestion, accept: boolean) =>
    action.run(async () => {
      const res = await api.confirmSavings({ suggestion_id: s.id, accept, user_confirmed: true });
      if (res.message) {
        setDone(res.message);
        void hapticSuccess();
      }
      invalidate('money', 'movements');
    });

  if (done)
    return (
      <Card tone="mint" style={styles.done}>
        <Icon name="jar" size={28} color={theme.color.brand} />
        <View style={styles.flex} accessibilityLiveRegion="polite">
          <Txt variant="strong">{renderReceived(done)}</Txt>
        </View>
        <SimulatedBadge />
      </Card>
    );
  if (suggestion === null) return null;
  return (
    <Card>
      <View style={styles.head}>
        <View style={styles.bubble}>
          <Icon name="jar" size={24} color={theme.color.warn} />
        </View>
        <SimulatedBadge />
      </View>
      <Txt variant="heading" accessibilityRole="text">
        {t('MSG_SAVE_SUGGEST', { percent: suggestion.percent, amount: suggestion.amount })}
      </Txt>
      {action.error ? <ErrorNote id={action.error} /> : null}
      <Button label={t('UI_SAVE_YES')} busy={action.busy} onPress={() => answer(suggestion, true)} />
      <Button label={t('UI_SAVE_NO')} tone="ghost" disabled={action.busy} onPress={() => answer(suggestion, false)} />
    </Card>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bubble: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.color.warnBg, alignItems: 'center', justifyContent: 'center' },
  done: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 14 },
});
