import type { mobile } from '@plata-clara/core';
import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { clockSteps, holdElapsed, isClosed, type ClockStep } from '../lib/clock';
import { useNow, useReduceMotion } from '../lib/hooks';
import { docLabel } from '../lib/labels';
import { t, tOr } from '../lib/t';
import { theme } from '../lib/theme';
import { Card } from './Card';
import { Icon } from './Icon';
import { Txt } from './Txt';

const STATE_LABEL = { done: 'UI_CLOCK_STEP_DONE', now: 'UI_CLOCK_STEP_NOW', next: 'UI_CLOCK_STEP_NEXT' } as const;

const stepText = ({ label }: ClockStep): string =>
  label.id === 'MSG_CASE_MISSING_ITEM' ? tOr('MSG_CASE_MISSING_ITEM', { doc_name: label.doc }, docLabel(label.doc)) : t(label.id as 'UI_CLOCK_MORE_INFO');

function NowDot() {
  const reduce = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1800, useNativeDriver: Platform.OS !== 'web' }));
    loop.start();
    return () => loop.stop();
  }, [reduce, pulse]);
  return (
    <View style={[styles.dot, styles.now]}>
      <Animated.View
        style={[styles.halo, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }] }]}
      />
      <View style={styles.core} />
    </View>
  );
}

/** Pasos y tiempos salen solo del estado público: no hay otra entrada posible. */
export function CaseClock({ hold }: { hold: z.infer<typeof mobile.HoldDetailRes> }) {
  const now = useNow(15_000);
  const steps = clockSteps(hold);
  return (
    <Card>
      <Txt variant="heading">{t('UI_CLOCK_TITLE')}</Txt>
      <View>
        {steps.map((step, i) => (
          <View key={step.key} accessible accessibilityLabel={`${stepText(step)}. ${t(STATE_LABEL[step.state])}`} style={styles.step}>
            <View style={styles.rail}>
              {step.state === 'now' ? (
                <NowDot />
              ) : (
                <View style={[styles.dot, step.state === 'done' ? styles.done : styles.next]}>
                  {step.state === 'done' ? <Icon name={step.key === 'rejected' ? 'cross' : 'check'} size={14} color={theme.color.onBrand} /> : null}
                </View>
              )}
              {i < steps.length - 1 ? <View style={[styles.line, step.state === 'done' ? styles.lineDone : null]} /> : null}
            </View>
            <View style={styles.stepText}>
              <Txt variant={step.state === 'next' ? 'body' : 'strong'} color={step.state === 'next' ? 'soft' : 'ink'}>
                {stepText(step)}
              </Txt>
              {step.at === null ? null : (
                <Txt variant="small" color="soft">
                  {t('UI_DATETIME', { when: step.at })}
                </Txt>
              )}
            </View>
          </View>
        ))}
      </View>
      <View style={styles.times}>
        <Txt variant="strong">{t('MSG_CASE_ELAPSED', { elapsed: holdElapsed(hold, now) })}</Txt>
        {isClosed(hold.status) ? null : <Txt color="soft">{t('MSG_CASE_ETA', { eta: hold.eta_minutes })}</Txt>}
      </View>
    </Card>
  );
}
const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: 14, minHeight: 56 },
  rail: { alignItems: 'center', width: 26 },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  done: { backgroundColor: theme.color.brand },
  now: { backgroundColor: theme.color.mango },
  next: { borderWidth: 2, borderColor: theme.color.line, backgroundColor: theme.color.card },
  halo: { position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: theme.color.mango },
  core: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.color.brandDeep },
  line: { flex: 1, width: 2, backgroundColor: theme.color.line, marginVertical: 2 },
  lineDone: { backgroundColor: theme.color.brand },
  stepText: { flex: 1, paddingBottom: 14 },
  times: { borderTopWidth: 1, borderTopColor: theme.color.line, paddingTop: 14, gap: 2 },
});
