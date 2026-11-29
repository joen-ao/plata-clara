import { Redirect, useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { DocArt } from '../../../components/Art';
import { Button } from '../../../components/Button';
import { DocumentSource } from '../../../components/DocumentSource';
import { Night } from '../../../components/Night';
import { Screen } from '../../../components/Screen';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { KIND_BY_INCOME, pickDemoContract, upload } from '../../../lib/documents';
import { drafts } from '../../../lib/drafts';
import { isDemo } from '../../../lib/env';
import { typeHint } from '../../../lib/labels';
import { t } from '../../../lib/t';

export default function Documento() {
  const router = useRouter();
  const type = drafts.income?.type;
  if (type === undefined || type === 'family') return <Redirect href="/expediente/nuevo" />;

  return (
    <Screen title={t('UI_DOC_TITLE')} back>
      <Txt color="soft">{typeHint(type)}</Txt>
      <DocumentSource
        intro={<Night art={<DocArt />} style={styles.art} />}
        extra={isDemo && type === 'client' ? { label: t('UI_DEMO_CONTRACT'), load: pickDemoContract } : null}
        process={async (file, onStage) => {
          const documentId = await upload(file, KIND_BY_INCOME[type]);
          onStage(t('MSG_FILE_EXTRACTING'));
          const res = await api.extract(documentId);
          drafts.income = { type, documentId, messageId: res.message_id, ...(res.extraction === null ? {} : { extraction: res.extraction }) };
          router.push('/expediente/revisar');
        }}
      />
      <Button
        label={t('UI_DOC_WRITE')}
        tone="ghost"
        onPress={() => {
          drafts.income = { type, messageId: 'MSG_FILE_REVIEW' };
          router.push('/expediente/revisar');
        }}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({ art: { height: 220 } });
