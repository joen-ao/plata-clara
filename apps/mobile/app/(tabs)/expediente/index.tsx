import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import type { IconName } from '../../../components/Icon';
import { Row } from '../../../components/Row';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { correctionDraft } from '../../../lib/declaration';
import { drafts } from '../../../lib/drafts';
import { contactStatus, countryLabel, sourceStatus, sourceSummary } from '../../../lib/labels';
import { useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';

const ICON: Record<'client' | 'family' | 'sale' | 'salary', IconName> = { client: 'doc', family: 'person', sale: 'bag', salary: 'briefcase' };
const TONE = { pending_review: 'neutral', accepted: 'mint', needs_info: 'warn' } as const;

export default function Expediente() {
  const router = useRouter();
  const res = useResource('sources', ['sources'], api.incomeSources);
  const add = <Button label={t('UI_FILE_ADD')} icon="plus" onPress={() => router.push('/expediente/nuevo')} />;
  const empty = res.data !== null && res.data.sources.length === 0 && res.data.contacts.length === 0;

  return (
    <Screen title={t('UI_FILE_TITLE')} onRefresh={res.refresh} refreshing={res.refreshing}>
      {res.loading ? <Skeleton /> : null}
      {res.data === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {empty ? (
        <Card style={styles.empty}>
          <Txt variant="heading" accessibilityRole="text" center>
            {t('MSG_FILE_EMPTY')}
          </Txt>
        </Card>
      ) : null}
      {res.data ? add : null}
      {res.data && res.data.sources.length > 0 ? (
        <>
          <Txt variant="heading">{t('UI_FILE_SOURCES')}</Txt>
          {res.data.sources.map((s) => (
            <Card key={s.id}>
              <Row
                icon={ICON[s.type]}
                title={s.payer_name}
                subtitle={sourceSummary(s)}
              />
              <Badge label={sourceStatus(s.status)} tone={TONE[s.status]} />
              {s.status === 'needs_info' ? (
                <Button
                  label={t('UI_SOURCE_FIX')}
                  tone="mango"
                  onPress={() => {
                    drafts.income = correctionDraft(s);
                    router.push('/expediente/revisar');
                  }}
                />
              ) : null}
            </Card>
          ))}
        </>
      ) : null}
      {res.data && res.data.contacts.length > 0 ? (
        <>
          <Txt variant="heading">{t('UI_FILE_CONTACTS')}</Txt>
          <Card>
            {res.data.contacts.map((c) => (
              <Row
                key={c.id}
                icon="person"
                title={c.name}
                {...(c.country === null ? {} : { subtitle: countryLabel(c.country) })}
                end={<Badge label={contactStatus(c.status)} tone={c.status === 'active' ? 'mint' : 'neutral'} />}
              />
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({ empty: { paddingVertical: 40 } });
