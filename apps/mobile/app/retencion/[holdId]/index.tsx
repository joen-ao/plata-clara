import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { CaseClock } from '../../../components/CaseClock';
import { DeclarationOptions } from '../../../components/Declaration';
import { holdStatusText, ReleasedCard } from '../../../components/Holds';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { isClosed } from '../../../lib/clock';
import { acceptsDeclaration, docsToSend, needsDocs } from '../../../lib/declaration';
import { docLabel, money } from '../../../lib/labels';
import { useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';
import { theme } from '../../../lib/theme';

export default function Retencion() {
  const router = useRouter();
  const { holdId } = useLocalSearchParams<{ holdId: string }>();
  const res = useResource(`hold:${holdId}`, ['holds'], () => api.hold(holdId));
  const hold = res.data;
  const needsDoc = hold !== null && needsDocs(hold.status);
  const docs = hold ? docsToSend(hold) : [];
  const declares = hold !== null && acceptsDeclaration(hold);

  return (
    <Screen title={t('UI_HOLD_TITLE')} back onRefresh={res.refresh} refreshing={res.refreshing}>
      {res.loading ? <Skeleton /> : null}
      {hold === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {hold ? (
        <>
          {hold.status === 'released' ? (
            <ReleasedCard hold={hold} />
          ) : (
            <Card>
              <Txt variant="label" color="soft">
                {t(hold.public_category)}
              </Txt>
              <Txt variant="display">{money(hold.amount)}</Txt>
              <Badge label={holdStatusText(hold)} tone={needsDoc ? 'warn' : 'neutral'} />
              {hold.status === 'rejected' ? null : <Txt>{t('MSG_HOLD_SOURCE_OF_FUNDS', { amount: hold.amount })}</Txt>}
            </Card>
          )}
          {needsDoc ? (
            <Card>
              <Txt variant="heading">{t('MSG_HOLD_DOCS_REQUIRED')}</Txt>
              {docs.map((doc, i) => (
                <View key={i} style={styles.doc}>
                  <Icon name="doc" size={22} color={theme.color.brand} />
                  <Txt style={styles.flex}>{docLabel(doc)}</Txt>
                </View>
              ))}
              {declares ? <DeclarationOptions holdId={hold.id} /> : null}
              <Button label={t('UI_HOLD_UPLOAD')} icon="plus" tone={declares ? 'ghost' : 'primary'} onPress={() => router.push(`/retencion/${hold.id}/subir`)} />
            </Card>
          ) : null}
          <CaseClock hold={hold} />
          {isClosed(hold.status) ? <Button label={t('UI_GO_HOME')} onPress={() => router.dismissTo('/')} /> : null}
        </>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({ doc: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' }, flex: { flex: 1 } });
