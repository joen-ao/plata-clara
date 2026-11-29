import { Pressable, StyleSheet, View } from 'react-native';
import type { Dictation } from '../lib/dictation';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { MicRingsArt } from './Art';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { Night } from './Night';
import { Txt } from './Txt';

interface Props {
  dictation: Dictation;
  startLabel: string;
  look?: 'button' | 'panel';
}

export function DictationButton({ dictation, startLabel, look = 'button' }: Props) {
  if (dictation.unavailable)
    return (
      <Card tone="warn">
        <Txt weight={500} color="warn" accessibilityLiveRegion="polite">
          {t('MSG_FILE_VOICE_UNAVAILABLE')}
        </Txt>
      </Card>
    );
  const { listening } = dictation;
  const label = listening ? t('UI_VOICE_STOP') : startLabel;
  const toggle = () => (listening ? dictation.stop() : void dictation.start());
  const status = listening ? t('UI_VOICE_LISTENING') : null;

  if (look === 'panel')
    return (
      <Night art={<MicRingsArt strong={listening} />} style={styles.panel}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={toggle} style={({ pressed }) => [styles.press, pressed ? styles.pressed : null]}>
          <View style={styles.mic}>
            <Icon name={listening ? 'stop' : 'mic'} size={36} color={theme.color.onNight} />
          </View>
          <Txt variant="button" center color="onNight">
            {label}
          </Txt>
        </Pressable>
        {status === null ? null : (
          <Txt variant="label" center color="mint" accessibilityLiveRegion="polite">
            {status}
          </Txt>
        )}
      </Night>
    );
  return (
    <View style={styles.button}>
      <Button label={label} icon={listening ? 'stop' : 'mic'} tone={listening ? 'primary' : 'secondary'} onPress={toggle} />
      {status === null ? null : (
        <Txt variant="label" center color="violet" accessibilityLiveRegion="polite">
          {status}
        </Txt>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  button: { gap: 8 },
  panel: { minHeight: 240, paddingTop: 54, paddingBottom: 24, alignItems: 'center', gap: 8 },
  press: { alignItems: 'center', gap: 18 },
  pressed: { opacity: 0.82 },
  mic: { width: 92, height: 92, borderRadius: 46, borderWidth: 3, borderColor: theme.color.mint, backgroundColor: theme.color.violet, alignItems: 'center', justifyContent: 'center' },
});
