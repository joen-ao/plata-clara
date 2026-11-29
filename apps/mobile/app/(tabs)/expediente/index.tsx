import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { FolderArt } from '../../../components/Art';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { SourceRow } from '../../../components/Declaration';
import { Night } from '../../../components/Night';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { correctionDraft } from '../../../lib/declaration';
import { drafts } from '../../../lib/drafts';
import { contactStatus, countryLabel, sourceStatus } from '../../../lib/labels';
import { useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';
import { theme } from '../../../lib/theme';

const ICON = { client: 'doc', family: 'person', sale: 'bag', salary: 'briefcase' } as const;
const TONE = { pending_review: 'lilac', accepted: 'violet', needs_info: 'warn' } as const;

export default function Expediente() {
  const router = useRouter();
  const res = useResource('sources', ['sources'], api.incomeSources);
  const sources = res.data?.sources ?? [];
  const contacts = res.data?.contacts ?? [];
  const empty = res.data !== null && sources.length === 0 && contacts.length === 0;
  const add = (tone: 'primary' | 'secondary' | 'light') => <Button label={t('UI_FILE_ADD')} tone={tone} onPress={() => router.push('/expediente/nuevo')} />;

  return (
    <Screen tab title={t('UI_FILE_TITLE')} titleLook="page" onRefresh={res.refresh} refreshing={res.refreshing}>
      {res.loading ? <Skeleton /> : null}
      {res.data === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {empty ? (
        <Night shape="tall" art={<FolderArt />} style={styles.empty}>
          <Txt variant="lead" color="onNight">
            {t('MSG_FILE_EMPTY')}
          </Txt>
          {add('light')}
        </Night>
      ) : null}
      {sources.length > 0 ? (
        <>
          <Txt color="soft" accessibilityRole="header" style={styles.sub}>
            {t('UI_FILE_SOURCES')}
          </Txt>
          {sources.map((s) => (
            <Card key={s.id}>
              <SourceRow source={s} icon={ICON[s.type]} />
              <View style={styles.state}>
                <View>
                  <Badge label={sourceStatus(s.status)} tone={TONE[s.status]} />
                </View>
                {s.status === 'needs_info' ? (
                  <Button
                    small
                    label={t('UI_SOURCE_FIX')}
                    onPress={() => {
                      drafts.income = correctionDraft(s);
                      router.push('/expediente/revisar');
                    }}
                  />
                ) : null}
              </View>
            </Card>
          ))}
        </>
      ) : null}
      {res.data && !empty ? add(sources.some((s) => s.status === 'needs_info') ? 'secondary' : 'primary') : null}
      {contacts.length > 0 ? (
        <>
          <Txt variant="heading" style={styles.section}>
            {t('UI_FILE_CONTACTS')}
          </Txt>
          <View style={styles.chips}>
            {contacts.map((c) => (
              <View key={c.id} accessible accessibilityLabel={[c.name, c.country === null ? null : countryLabel(c.country), contactStatus(c.status)].filter((x) => x !== null).join('. ')} style={styles.chip}>
                <Txt weight={500}>{c.name}</Txt>
                {c.status === 'active' ? null : (
                  <Txt variant="small" color="faint">
                    {contactStatus(c.status)}
                  </Txt>
                )}
              </View>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({
  empty: { minHeight: 480, paddingTop: 244, paddingBottom: 28, paddingHorizontal: 24, gap: 22, justifyContent: 'flex-end' },
  sub: { marginTop: -6 },
  state: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  section: { marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { maxWidth: '100%', backgroundColor: theme.color.card, borderRadius: theme.radius, paddingVertical: 12, paddingHorizontal: 18 },
});
