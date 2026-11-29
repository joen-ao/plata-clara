import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { noticeTarget, noticeText } from '../../../lib/notice';
import { invalidate, useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';
import { theme } from '../../../lib/theme';

export default function Aviso() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const res = useResource('notices', ['notices'], api.notices);
  const notice = res.data?.notices.find((n) => n.id === id);
  const unread = notice !== undefined && !notice.read;

  useEffect(() => {
    if (!unread) return;
    api.readNotice(id).then(
      () => invalidate('notices'),
      () => undefined,
    );
  }, [unread, id]);

  const target = notice ? noticeTarget(notice) : null;
  return (
    <Screen title={t('UI_NOTICE_TITLE')} back>
      {res.loading ? <Skeleton rows={2} /> : null}
      {res.data === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {res.data && !notice ? (
        <Card>
          <Txt color="soft">{t('MSG_NOTICES_EMPTY')}</Txt>
        </Card>
      ) : null}
      {notice ? (
        <>
          <Card>
            <Txt variant="small" color="soft">
              {t('UI_DATETIME', { when: notice.sent_at })}
            </Txt>
            <Txt variant="heading" accessibilityRole="text">
              {noticeText(notice)}
            </Txt>
          </Card>
          <View style={styles.code} accessible accessibilityLabel={t('MSG_NOTICE_CODE_LABEL', { notice_code: notice.code })}>
            <Txt variant="hero" center selectable style={styles.codeText}>
              {notice.code}
            </Txt>
            <Txt variant="small" center>
              {t('MSG_NOTICE_CODE_LABEL', { notice_code: notice.code })}
            </Txt>
          </View>
          <Txt variant="small" color="soft" center>
            {t('MSG_NOTICE_FOOTER')}
          </Txt>
          {target === null ? null : <Button label={t('UI_NOTICE_OPEN')} onPress={() => router.push(target)} />}
        </>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({
  code: { backgroundColor: theme.color.mango, borderRadius: theme.radius, paddingVertical: 30, paddingHorizontal: 16, gap: 6 },
  codeText: { letterSpacing: 2 },
});
