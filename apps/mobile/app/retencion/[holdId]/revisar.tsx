import { Money, renderReceived, type RenderedMessage } from '@plata-clara/core';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Amount } from '../../../components/Amount';
import { SealArt } from '../../../components/Art';
import { Button } from '../../../components/Button';
import { Card, End } from '../../../components/Card';
import { Field } from '../../../components/Field';
import { Night } from '../../../components/Night';
import { Row } from '../../../components/Row';
import { Screen } from '../../../components/Screen';
import { ErrorNote, ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { docsToSend } from '../../../lib/declaration';
import { drafts } from '../../../lib/drafts';
import { useAction } from '../../../lib/hooks';
import { docLabel, money } from '../../../lib/labels';
import { invalidate, useResource } from '../../../lib/resource';
import { useRoom } from '../../../lib/room';
import { fitSize } from '../../../lib/text';
import { t } from '../../../lib/t';
import { theme } from '../../../lib/theme';

const NOTE_MAX = 280;

/** Los dos montos lado a lado; si no caben con letra cómoda, uno debajo del otro. */
function Compare({ message }: { message: RenderedMessage }) {
  const { room, scale } = useRoom();
  const doc = Money.safeParse(message.fields['doc_amount']);
  const paid = Money.safeParse(message.fields['movement_amount']);
  if (!doc.success || !paid.success) return null;
  const texts = [money(doc.data), money(paid.data)] as const;
  const inner = room - 40;
  const beside = (inner - 10) / 2 - 28;
  const stacked = Math.min(...texts.map((x) => fitSize(x, 24, beside, scale))) < 17;
  const space = stacked ? inner - 28 : beside;
  return (
    <View style={[styles.tiles, stacked ? styles.stacked : null]}>
      <View style={[styles.tile, stacked ? styles.tall : null, styles.theirs]}>
        <Txt variant="small" color="warn">
          {t('UI_HOLD_CHECK_TITLE')}
        </Txt>
        <Amount value={texts[0]} max={24} room={space} color="warn" />
      </View>
      <View style={[styles.tile, stacked ? styles.tall : null, styles.mine]}>
        <Txt variant="small" color="violetDeep">
          {t('UI_HOLD_TITLE')}
        </Txt>
        <Amount value={texts[1]} max={24} room={space} color="violetDeep" />
      </View>
    </View>
  );
}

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
      {ok ? (
        <Night style={styles.ok}>
          <SealArt />
          {draft.last.messages.map((m, i) => (
            <Txt key={i} variant="title" accessibilityRole="alert" color="onNight">
              {renderReceived(m)}
            </Txt>
          ))}
        </Night>
      ) : (
        <Card style={styles.check}>
          {draft.last.messages.map((m, i) => (
            <Fragment key={i}>
              <Compare message={m} />
              <Txt variant="row" accessibilityRole="alert" style={styles.says}>
                {renderReceived(m)}
              </Txt>
            </Fragment>
          ))}
        </Card>
      )}
      {hold && missing >= 0 ? (
        <Card>
          <Txt variant="heading">{t('MSG_HOLD_DOCS_REQUIRED')}</Txt>
          {docs[missing] ? <Row look="square" icon="doc" title={docLabel(docs[missing])} /> : null}
          <Button small label={t('UI_HOLD_UPLOAD')} onPress={() => uploadAgain(missing)} />
        </Card>
      ) : null}
      {hold && missing < 0 ? (
        <>
          <Field label={t('UI_HOLD_NOTE')} value={note} onChangeText={setNote} multiline tall={ok ? 132 : 104} maxLength={NOTE_MAX} />
          <End>
            {action.error ? <ErrorNote id={action.error} /> : null}
            {ok ? null : <Button label={t('UI_HOLD_UPLOAD_OTHER')} onPress={() => uploadAgain(draft.lastIndex)} />}
            <Button label={t(ok ? 'UI_HOLD_SEND' : 'UI_HOLD_SEND_ANYWAY')} tone={ok ? 'primary' : 'ghost'} busy={action.busy} onPress={submit} />
          </End>
        </>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({
  ok: { gap: 18, paddingVertical: 28, paddingHorizontal: 24 },
  check: { gap: 18 },
  says: { lineHeight: 24, letterSpacing: -0.17 },
  tiles: { flexDirection: 'row', gap: 10 },
  stacked: { flexDirection: 'column' },
  tile: { flexGrow: 1, flexShrink: 1, flexBasis: 0, borderRadius: theme.radiusSm, padding: 14, gap: 4 },
  tall: { flexBasis: 'auto' },
  theirs: { backgroundColor: theme.color.warnBg },
  mine: { backgroundColor: theme.color.lilac },
});
