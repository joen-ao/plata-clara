import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Flags, Tips } from '../../../components/Flags';
import { Screen } from '../../../components/Screen';
import { Working } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { Verdict } from '../../../components/Verdict';
import { api } from '../../../lib/api';
import { drafts } from '../../../lib/drafts';
import { explainView, FIXED_TIPS, type ExplainView } from '../../../lib/explain';
import { t } from '../../../lib/t';

/** La explicación llega aparte: si falla, el veredicto no cambia y se muestran los consejos fijos. */
function Explanation({ text, token }: { text: string; token: string }) {
  const [explain, setExplain] = useState<ExplainView | null>(null);
  useEffect(() => {
    let alive = true;
    api.explain({ explain_token: token }).then(
      (res) => alive && setExplain(explainView(res)),
      () => alive && setExplain(explainView(null)),
    );
    return () => {
      alive = false;
    };
  }, [token]);
  return explain === null ? <Working label={t('UI_VERIFY_READING')} /> : <Flags text={text} explain={explain} />;
}

export default function Resultado() {
  const router = useRouter();
  const draft = drafts.verify;
  if (draft === null) return <Redirect href="/avisos/verificar" />;
  const { text, result } = draft;
  const noticeId = result.notification_id;
  return (
    <Screen title={t('UI_VERIFY_TITLE')} back>
      <Verdict verdict={result.verdict} message={result.message} />
      {result.deflect_id === undefined ? null : (
        <Card>
          <Txt>{t(result.deflect_id)}</Txt>
        </Card>
      )}
      {result.verdict === 'genuine' && noticeId !== undefined ? <Button label={t('UI_VERIFY_SEE_NOTICE')} onPress={() => router.push(`/avisos/${noticeId}`)} /> : null}
      {result.verdict === 'genuine' ? null : result.explain_token === undefined ? <Tips ids={FIXED_TIPS} /> : <Explanation text={text} token={result.explain_token} />}
      <Button
        label={t('UI_VERIFY_AGAIN')}
        tone="ghost"
        onPress={() => {
          drafts.verify = null;
          router.dismissTo('/avisos/verificar');
        }}
      />
    </Screen>
  );
}
