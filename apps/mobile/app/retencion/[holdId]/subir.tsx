import { useLocalSearchParams, useRouter } from 'expo-router';
import { Card } from '../../../components/Card';
import { DocumentSource } from '../../../components/DocumentSource';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { KIND_BY_DOC, upload } from '../../../lib/documents';
import { docsToSend } from '../../../lib/declaration';
import { drafts } from '../../../lib/drafts';
import { docLabel } from '../../../lib/labels';
import { useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';

export default function Subir() {
  const router = useRouter();
  const params = useLocalSearchParams<{ holdId: string; doc?: string }>();
  const holdId = params.holdId;
  const index = Number(params.doc ?? '0');
  const res = useResource(`hold:${holdId}`, ['holds'], () => api.hold(holdId));
  const hold = res.data;
  const docs = hold ? docsToSend(hold) : [];
  const doc = docs[index] ?? docs[0];

  return (
    <Screen title={t('UI_DOC_TITLE')} back>
      {res.loading ? <Skeleton rows={1} /> : null}
      {hold === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {hold && doc ? (
        <>
          <Card>
            <Txt variant="strong">{docLabel(doc)}</Txt>
          </Card>
          <DocumentSource
            process={async (file, onStage) => {
              const documentId = await upload(file, KIND_BY_DOC[doc.doc_id]);
              onStage(t('MSG_DOC_READING'));
              // La lectura queda guardada en el documento; la comparación la hace el servidor sin IA.
              await api.extract(documentId);
              const last = await api.holdDocument(holdId, { document_id: documentId });
              const prev = drafts.hold?.holdId === holdId ? drafts.hold : { documentIds: {}, mismatch: {} };
              drafts.hold = {
                holdId,
                documentIds: { ...prev.documentIds, [index]: documentId },
                mismatch: { ...prev.mismatch, [index]: last.result !== 'ok' },
                last,
                lastIndex: index,
              };
              router.replace(`/retencion/${holdId}/revisar`);
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}
