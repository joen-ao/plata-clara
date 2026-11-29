import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { ErrorState, Skeleton } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { noticeText } from '../../../lib/notice';
import { useResource } from '../../../lib/resource';
import { t } from '../../../lib/t';
import { theme } from '../../../lib/theme';

export default function Avisos() {
  const router = useRouter();
  const res = useResource('notices', ['notices'], api.notices);
  return (
    <Screen title={t('UI_TAB_NOTICES')} onRefresh={res.refresh} refreshing={res.refreshing}>
      <Card tone="deep">
        <View style={styles.row}>
          <View style={styles.seal}>
            <Icon name="seal" size={28} color={theme.color.ink} />
          </View>
          <Txt variant="heading" color="onBrand" accessibilityRole="text" style={styles.flex}>
            {t('UI_VERIFY_TITLE')}
          </Txt>
        </View>
        <Txt color="onDeepSoft">{t('MSG_VERIFY_PROMPT')}</Txt>
        <Button label={t('UI_VERIFY_SUBMIT')} tone="mango" onPress={() => router.push('/avisos/verificar')} />
      </Card>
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
          <Card>
            <View style={styles.meta}>
              <Txt variant="small" color="soft">
                {t('UI_DATETIME', { when: n.sent_at })}
              </Txt>
              {n.read ? null : <Badge label={t('UI_NOTICE_NEW')} tone="mint" />}
            </View>
            <Txt variant={n.read ? 'body' : 'strong'}>{noticeText(n)}</Txt>
            <Txt variant="label" color="brand">
              {t('MSG_NOTICE_CODE_LABEL', { notice_code: n.code })}
            </Txt>
          </Card>
        </Pressable>
      ))}
      <Txt variant="small" color="soft" center>
        {t('MSG_NOTICE_FOOTER')}
      </Txt>
    </Screen>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  seal: { width: 52, height: 52, borderRadius: 26, backgroundColor: theme.color.mango, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 28, gap: 8 },
  pressed: { opacity: 0.8 },
});
