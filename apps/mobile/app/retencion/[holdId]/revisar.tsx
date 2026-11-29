import { renderReceived } from '@plata-clara/core';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Field } from '../../../components/Field';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { ErrorNote, ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { docsToSend } from '../../../lib/declaration';
import { drafts } from '../../../lib/drafts';
import { useAction } from '../../../lib/hooks';
import { docLabel } from '../../../lib/labels';
import { invalidate, useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';
import { theme } from '../../../lib/theme';

const NOTE_MAX = 280;

export default function Revisar() {
  const router = useRouter();
  const { holdId } = useLocalSearchParams<{ holdId: string }>();
  const res = useResource(`hold:${holdId}`, ['holds'], () => api.hold(holdId));
  const action = useAction();
  const [note, setNote] = useState('');
  const draft = drafts.hold?.holdId === holdId ? drafts.hold : null;
  if (draft === null) return <Redirect href={`/retencion/${holdId}`} />;

  const hold = res.data;
  const docs = hold ? docsToSend(hold) : [];
  const missing = docs.findIndex((_, i) => draft.documentIds[i] === undefined);
  const ok = draft.last.result === 'ok';
  const anyMismatch = Object.values(draft.mismatch).some(Boolean);

  const submit = () =>
    action.run(async () => {
      const text = note.trim();
      await api.holdSubmit(holdId, { document_ids: Object.values(draft.documentIds), acknowledged_mismatch: anyMismatch, ...(text === '' ? {} : { user_note: text }) });
      drafts.hold = null;
      invalidate('holds', 'notices');
      router.replace(`/retencion/${holdId}/enviado`);
    });
  const uploadAgain = (i: number) => router.push({ pathname: '/retencion/[holdId]/subir', params: { holdId, doc: String(i) } });

  return (
    <Screen title={t('UI_HOLD_CHECK_TITLE')} back>
      {res.loading ? <Skeleton rows={1} /> : null}
      {hold === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      <Card tone={ok ? 'mint' : 'warn'}>
        <View style={[styles.seal, { backgroundColor: ok ? theme.color.brand : theme.color.mango }]}>
          <Icon name={ok ? 'check' : 'warn'} size={26} color={ok ? theme.color.onBrand : theme.color.ink} />
        </View>
        {draft.last.messages.map((m, i) => (
          <Txt key={i} variant="heading" accessibilityRole="alert" color={ok ? 'ink' : 'warn'}>
            {renderReceived(m)}
          </Txt>
        ))}
      </Card>
      {hold && missing >= 0 ? (
        <Card>
          <Txt variant="strong">{t('MSG_HOLD_DOCS_REQUIRED')}</Txt>
          <Txt>{docs[missing] ? docLabel(docs[missing]) : null}</Txt>
          <Button label={t('UI_HOLD_UPLOAD')} icon="plus" onPress={() => uploadAgain(missing)} />
        </Card>
      ) : null}
      {hold && missing < 0 ? (
        <>
          {ok ? null : <Button label={t('UI_HOLD_UPLOAD_OTHER')} icon="doc" onPress={() => uploadAgain(draft.lastIndex)} />}
          <Field label={t('UI_HOLD_NOTE')} value={note} onChangeText={setNote} multiline maxLength={NOTE_MAX} />
          {action.error ? <ErrorNote id={action.error} /> : null}
          <Button label={t(ok ? 'UI_HOLD_SEND' : 'UI_HOLD_SEND_ANYWAY')} tone={ok ? 'primary' : 'ghost'} busy={action.busy} onPress={submit} />
        </>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({ seal: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' } });
