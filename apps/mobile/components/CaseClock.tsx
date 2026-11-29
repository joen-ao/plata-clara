import type { mobile } from '@plata-clara/core';
import { StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { clockSteps, holdElapsed, isClosed, type ClockStep } from '../lib/clock';
import { useNow } from '../lib/hooks';
import { docLabel } from '../lib/labels';
import { useRoom } from '../lib/room';
import { t, tOr } from '../lib/t';
import { theme } from '../lib/theme';
import { Card } from './Card';
import { Txt } from './Txt';

const STATE_LABEL = { done: 'UI_CLOCK_STEP_DONE', now: 'UI_CLOCK_STEP_NOW', next: 'UI_CLOCK_STEP_NEXT' } as const;

const stepText = ({ label }: ClockStep): string =>
  label.id === 'MSG_CASE_MISSING_ITEM' ? tOr('MSG_CASE_MISSING_ITEM', { doc_name: label.doc }, docLabel(label.doc)) : t(label.id as 'UI_CLOCK_MORE_INFO');

/** Debajo de la barra va el nombre corto; el documento que falta ya está arriba y en la etiqueta accesible. */
const shortText = (step: ClockStep): string => (step.key === 'more_info' ? t('UI_CLOCK_MORE_INFO') : stepText(step));

const spoken = (step: ClockStep): string => [stepText(step), t(STATE_LABEL[step.state]), step.at === null ? null : t('UI_DATETIME', { when: step.at })].filter((x) => x !== null).join('. ');

const inkOf = (step: ClockStep): 'faint' | 'warn' | 'ink' => (step.state === 'next' || step.key === 'rejected' ? 'faint' : step.key === 'more_info' && step.state === 'now' ? 'warn' : 'ink');

const GAP = 8;

/** Pasos y tiempos salen solo del estado público: no hay otra entrada posible. */
export function CaseClock({ hold }: { hold: z.infer<typeof mobile.HoldDetailRes> }) {
  const now = useNow(15_000);
  const { room, scale } = useRoom();
  const steps = clockSteps(hold);
  const released = hold.status === 'released';
  // Cada columna tiene que aguantar la palabra más larga ("documento") sin partirla.
  const fits = Math.floor((room - 40 + GAP) / (70 * scale + GAP));
  const columns = fits >= steps.length ? steps.length : fits >= 2 ? 2 : 1;
  return (
    <Card style={styles.card}>
      {released ? null : <Txt variant="heading">{t('UI_CLOCK_TITLE')}</Txt>}
      <View style={styles.steps}>
        {steps.map((step) => (
          <View key={step.key} accessible accessibilityLabel={spoken(step)} style={[styles.step, { flexBasis: `${Math.floor(100 / columns) - 4}%` }]}>
            <View style={[styles.bar, step.state === 'done' ? styles.done : null]}>{step.state === 'now' ? <View style={styles.half} /> : null}</View>
            <Txt variant="small" weight={step.state === 'next' ? 400 : 600} color={inkOf(step)} style={styles.name}>
              {shortText(step)}
            </Txt>
          </View>
        ))}
      </View>
      {released ? null : (
        <View style={styles.times}>
          <Txt variant="strong">{t('MSG_CASE_ELAPSED', { elapsed: holdElapsed(hold, now) })}</Txt>
          {isClosed(hold.status) ? null : (
            <Txt variant="small" color="faint">
              {t('MSG_CASE_ETA', { eta: hold.eta_minutes })}
            </Txt>
          )}
        </View>
      )}
    </Card>
  );
}
const styles = StyleSheet.create({
  card: { gap: 16 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 12 },
  step: { flexGrow: 1, flexShrink: 1, gap: 8 },
  bar: { height: 6, borderRadius: 6, overflow: 'hidden', backgroundColor: theme.color.track },
  done: { backgroundColor: theme.color.violet },
  half: { width: '50%', height: 6, backgroundColor: theme.color.violet },
  name: { letterSpacing: -0.1 },
  times: { gap: 2 },
});
