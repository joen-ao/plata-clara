import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../../components/Button';
import { DictationButton } from '../../../components/DictationButton';
import { Field } from '../../../components/Field';
import { Screen } from '../../../components/Screen';
import { ErrorNote } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { useDictation } from '../../../lib/dictation';
import { drafts } from '../../../lib/drafts';
import { useAction } from '../../../lib/hooks';
import { t } from '../../../lib/t';

const MIN = 3;
const MAX = 2000;

export default function Verificar() {
  const router = useRouter();
  const action = useAction();
  const [text, setText] = useState('');
  const [spoken, setSpoken] = useState(false);
  const dictation = useDictation((said) => {
    setSpoken(true);
    setText(said.slice(0, MAX));
  });
  const type = (v: string) => {
    setSpoken(false);
    setText(v);
  };

  const submit = () =>
    action.run(async () => {
      dictation.stop();
      const result = await api.verify({ text, input_mode: spoken ? 'voice' : 'paste' });
      drafts.verify = { text, result };
      router.push('/avisos/resultado');
    });

  return (
    <Screen
      title={t('UI_VERIFY_TITLE')}
      back
      footer={
        <>
          {action.error ? <ErrorNote id={action.error} /> : null}
          <Button label={t('UI_VERIFY_SUBMIT')} icon="seal" busy={action.busy} disabled={text.trim().length < MIN} onPress={submit} />
        </>
      }
    >
      <Txt>{t('MSG_VERIFY_PROMPT')}</Txt>
      <Field label={t('UI_VERIFY_FIELD')} value={text} onChangeText={type} multiline maxLength={MAX} autoCorrect={false} />
            <Button
        label={t('UI_VERIFY_PASTE')}
        icon="paste"
        tone="secondary"
        onPress={() => {
          Clipboard.getStringAsync().then(
            (v) => type(v.slice(0, MAX)),
            () => undefined,
          );
        }}
      />
      <DictationButton dictation={dictation} startLabel={t('UI_VERIFY_DICTATE')} />
      <Txt variant="small" color="soft">
        {t('MSG_NOTICE_FOOTER')}
      </Txt>
    </Screen>
  );
}
