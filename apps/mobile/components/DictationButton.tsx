import { View } from 'react-native';
import type { Dictation } from '../lib/dictation';
import { t } from '../lib/t';
import { Button } from './Button';
import { Card } from './Card';
import { Txt } from './Txt';

export function DictationButton({ dictation, startLabel }: { dictation: Dictation; startLabel: string }) {
  if (dictation.unavailable)
    return (
      <Card tone="warn">
        <Txt color="warn" accessibilityLiveRegion="polite">
          {t('MSG_FILE_VOICE_UNAVAILABLE')}
        </Txt>
      </Card>
    );
  return (
    <View style={{ gap: 8 }}>
      <Button
        label={dictation.listening ? t('UI_VOICE_STOP') : startLabel}
        icon={dictation.listening ? 'stop' : 'mic'}
        tone={dictation.listening ? 'mango' : 'secondary'}
        onPress={() => (dictation.listening ? dictation.stop() : void dictation.start())}
      />
      {dictation.listening ? (
        <Txt variant="label" center color="brand" accessibilityLiveRegion="polite">
          {t('UI_VOICE_LISTENING')}
        </Txt>
      ) : null}
    </View>
  );
}
