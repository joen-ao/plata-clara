import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../../components/Button';
import { End } from '../../../components/Card';
import { DictationButton } from '../../../components/DictationButton';
import { Field } from '../../../components/Field';
import { Screen } from '../../../components/Screen';
import { ErrorNote, Working } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { useDictation } from '../../../lib/dictation';
import { drafts } from '../../../lib/drafts';
import { isDemo } from '../../../lib/env';
import { useAction } from '../../../lib/hooks';
import { t } from '../../../lib/t';

const MIN = 5;
const MAX = 1000;

export default function Voz() {
  const router = useRouter();
  const action = useAction();
  const [text, setText] = useState(drafts.demoTranscript ?? '');
  const [spoken, setSpoken] = useState(drafts.demoTranscript !== null);
  const dictation = useDictation((said) => {
    setSpoken(true);
    setText(said.slice(0, MAX));
  });

  const submit = () =>
    action.run(async () => {
      dictation.stop();
      const transcript = text.trim();
      const res = await api.declare({ transcript, input_mode: spoken ? 'voice' : 'text' });
      drafts.demoTranscript = null;
      const holdId = drafts.income?.type === 'family' ? drafts.income.holdId : undefined;
      drafts.income = { type: 'family', ...(holdId === undefined ? {} : { holdId }), transcript, declaration: res.declaration, messageId: res.message_id ?? 'MSG_FILE_REVIEW' };
      router.push('/expediente/revisar');
    });

  return (
    <Screen title={t('UI_VOICE_TITLE')} back>
      <Txt color="soft">{t('MSG_FILE_VOICE_PROMPT')}</Txt>
      {action.busy ? (
        <Working label={t('UI_VOICE_PROCESSING')} art="voice" />
      ) : (
        <>
          <DictationButton look="panel" dictation={dictation} startLabel={t('UI_VOICE_START')} />
          <Field
            label={t('UI_VOICE_FIELD')}
            value={text}
            onChangeText={(v) => {
              setSpoken(false);
              setText(v);
            }}
            multiline
            maxLength={MAX}
          />
          {isDemo ? (
            <Button
              label={t('UI_DEMO_DICTATION')}
              tone="ghost"
              onPress={() => {
                setSpoken(true);
                setText(t('UI_DEMO_DICTATION_TEXT'));
              }}
            />
          ) : null}
          <End>
            {action.error ? <ErrorNote id={action.error} /> : null}
            <Button label={t('UI_CONTINUE')} disabled={text.trim().length < MIN} onPress={submit} />
          </End>
        </>
      )}
    </Screen>
  );
}
