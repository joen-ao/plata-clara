import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Amount } from '../../../components/Amount';
import { CodeRingsArt } from '../../../components/Art';
import { Button } from '../../../components/Button';
import { Card, End } from '../../../components/Card';
import { Night } from '../../../components/Night';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { noticeTarget, noticeText } from '../../../lib/notice';
import { invalidate, useResource } from '../../../lib/resource';
import { useRoom } from '../../../lib/room';
import { t } from '../../../lib/t';

const label = (code: string): string => t('MSG_NOTICE_CODE_LABEL', { notice_code: code });

export default function Aviso() {
  const router = useRouter();
  const { room } = useRoom();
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
          <Card style={styles.notice}>
            <Txt variant="small" color="faint">
              {t('UI_DATETIME', { when: notice.sent_at })}
            </Txt>
            <Txt variant="lead">{noticeText(notice)}</Txt>
          </Card>
          <Night art={<CodeRingsArt />} style={styles.code}>
            <View accessible accessibilityLabel={label(notice.code)} style={styles.codeText}>
              <Txt center color="onNightSoft">
                {label(notice.code).replace(notice.code, '').trim()}
              </Txt>
              <Amount value={notice.code} max={46} room={room - 44} color="mint" center spacing={-0.02} />
            </View>
          </Night>
          <Txt color="soft" center>
            {t('MSG_NOTICE_FOOTER')}
          </Txt>
          {target === null ? null : (
            <End>
              <Button label={t('UI_NOTICE_OPEN')} onPress={() => router.push(target)} />
            </End>
          )}
        </>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({
  notice: { gap: 10 },
  code: { minHeight: 150, paddingVertical: 34, justifyContent: 'center' },
  codeText: { alignItems: 'center', gap: 12 },
});
