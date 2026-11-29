import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tag } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Night } from '../../../components/Night';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { face } from '../../../lib/face';
import { noticeText } from '../../../lib/notice';
import { useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';
import { theme } from '../../../lib/theme';

function CodeLine({ code }: { code: string }) {
  const line = t('MSG_NOTICE_CODE_LABEL', { notice_code: code });
  const at = line.lastIndexOf(code);
  return (
    <Txt variant="small" color="faint">
      {line.slice(0, at)}
      <Text style={[styles.code, face(700)]}>{code}</Text>
    </Txt>
  );
}

export default function Avisos() {
  const router = useRouter();
  const res = useResource('notices', ['notices'], api.notices);
  return (
    <Screen tab gap={14} title={t('UI_TAB_NOTICES')} titleLook="page" onRefresh={res.refresh} refreshing={res.refreshing}>
      <Night style={styles.verify}>
        <Txt variant="lead" color="onNight" style={styles.ask}>
          {t('UI_VERIFY_TITLE')}
        </Txt>
        <Txt color="onNightSoft">{t('MSG_VERIFY_PROMPT')}</Txt>
        <Button label={t('UI_VERIFY_SUBMIT')} tone="light" onPress={() => router.push('/avisos/verificar')} />
      </Night>
      {res.loading ? <Skeleton rows={2} /> : null}
      {res.data === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {res.data?.notices.length === 0 ? (
        <Card>
          <Txt color="soft">{t('MSG_NOTICES_EMPTY')}</Txt>
        </Card>
      ) : null}
      {res.data?.notices.map((n) => (
        <Pressable
          key={n.id}
          accessibilityRole="button"
          accessibilityLabel={[n.read ? null : t('UI_NOTICE_NEW'), noticeText(n), t('UI_DATETIME', { when: n.sent_at }), t('MSG_NOTICE_CODE_LABEL', { notice_code: n.code })].filter((x) => x !== null).join('. ')}
          onPress={() => router.push(`/avisos/${n.id}`)}
          style={({ pressed }) => (pressed ? styles.pressed : null)}
        >
          <Card style={styles.notice}>
            <View style={styles.meta}>
              <Txt variant="small" color="faint">
                {t('UI_DATETIME', { when: n.sent_at })}
              </Txt>
              {n.read ? null : <Tag label={t('UI_NOTICE_NEW')} />}
            </View>
            <Txt variant="row">{noticeText(n)}</Txt>
            <CodeLine code={n.code} />
          </Card>
        </Pressable>
      ))}
      <Txt variant="small" color="faint" center>
        {t('MSG_NOTICE_FOOTER')}
      </Txt>
    </Screen>
  );
}
const styles = StyleSheet.create({
  verify: { gap: 14 },
  ask: { fontSize: 28, lineHeight: 32, letterSpacing: -1.26 },
  notice: { gap: 8 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  code: { color: theme.color.violet },
  pressed: { opacity: 0.8 },
});
