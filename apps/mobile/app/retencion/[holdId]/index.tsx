import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '../../../components/Button';
import { Card, End } from '../../../components/Card';
import { CaseClock } from '../../../components/CaseClock';
import { DeclarationOptions } from '../../../components/Declaration';
import { HoldPanel, ReleasedCard } from '../../../components/Holds';
import { Row } from '../../../components/Row';
import { SaveSuggestionCard } from '../../../components/SaveSuggestion';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { isClosed } from '../../../lib/clock';
import { acceptsDeclaration, docsToSend, needsDocs } from '../../../lib/declaration';
import { docLabel } from '../../../lib/labels';
import { useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';

/** Con la plata libre, la misma sugerencia de Inicio. Sin ella no se muestra nada. */
function Suggestion() {
  const res = useResource('money', ['money'], api.moneySummary);
  return res.data ? <SaveSuggestionCard suggestion={res.data.pending_suggestion} /> : null;
}

export default function Retencion() {
  const router = useRouter();
  const { holdId } = useLocalSearchParams<{ holdId: string }>();
  const res = useResource(`hold:${holdId}`, ['holds'], () => api.hold(holdId));
  const hold = res.data;
  const needsDoc = hold !== null && needsDocs(hold.status);
  const docs = hold ? docsToSend(hold) : [];
  const declares = hold !== null && acceptsDeclaration(hold);
  // El panel ya dice qué pasa; el título queda para cuando no hay panel.
  const titled = hold === null || hold.status === 'rejected';
  const upload = (id: string) => <Button small label={t('UI_HOLD_UPLOAD')} tone={declares ? 'ghost' : 'primary'} onPress={() => router.push(`/retencion/${id}/subir`)} />;

  return (
    <Screen {...(titled ? { title: t('UI_HOLD_TITLE') } : {})} back gap={14} onRefresh={res.refresh} refreshing={res.refreshing}>
      {res.loading ? <Skeleton /> : null}
      {hold === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {hold ? (
        <>
          {hold.status === 'released' ? <ReleasedCard full hold={hold} /> : <HoldPanel hold={hold} />}
          {needsDoc ? (
            <Card>
              {hold.status === 'more_info' ? null : <Txt variant="heading">{t('MSG_HOLD_DOCS_REQUIRED')}</Txt>}
              {docs.map((doc, i) =>
                declares ? (
                  <Txt key={i} weight={500}>
                    {docLabel(doc)}
                  </Txt>
                ) : (
                  <Row key={i} look={hold.status === 'more_info' ? 'plain' : 'square'} icon="doc" title={docLabel(doc)} />
                ),
              )}
              {declares ? null : upload(hold.id)}
            </Card>
          ) : null}
          {needsDoc && declares ? (
            <Card>
              <DeclarationOptions holdId={hold.id} />
              {upload(hold.id)}
            </Card>
          ) : null}
          <CaseClock hold={hold} />
          {hold.status === 'released' ? <Suggestion /> : null}
          {isClosed(hold.status) ? (
            <End>
              <Button label={t('UI_GO_HOME')} tone="secondary" onPress={() => router.dismissTo('/')} />
            </End>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
