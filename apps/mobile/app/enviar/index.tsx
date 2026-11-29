import { mobile } from '@plata-clara/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { SimulatedBadge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Field } from '../../components/Field';
import { Screen } from '../../components/Screen';
import { ErrorState, Skeleton } from '../../components/States';
import { Txt } from '../../components/Txt';
import { api } from '../../lib/api';
import { checkSend } from '../../lib/amount';
import { drafts } from '../../lib/drafts';
import { money } from '../../lib/labels';
import { useResource } from '../../lib/resource';
import { t } from '../../lib/t';

const accepts = (amount_usd: number) => mobile.RemittancePreviewReq.safeParse({ amount_usd, beneficiary_id: 'seed-mama' }).success;

export default function Enviar() {
  const router = useRouter();
  const res = useResource('money', ['money'], api.moneySummary);
  const [raw, setRaw] = useState('');
  const usd = res.data?.balances.find((b) => b.currency === 'USD')?.available ?? null;
  const check = checkSend(raw, usd?.value ?? null, accepts);
  const flag = check.ok || check.reason === 'empty' ? undefined : t(check.reason === 'funds' ? 'MSG_INSUFFICIENT_FUNDS' : 'UI_SEND_INVALID');

  return (
    <Screen
      title={t('UI_SEND_MOM')}
      back
      aside={<SimulatedBadge />}
      footer={
        <Button
          label={t('UI_SEND_QUOTE')}
          disabled={!check.ok || usd === null}
          onPress={() => {
            if (!check.ok) return;
            drafts.sendAmount = check.value;
            router.push('/enviar/cotizacion');
          }}
        />
      }
    >
      {res.loading ? <Skeleton rows={1} /> : null}
      {res.data === null && res.error ? <ErrorState id={res.error} onRetry={res.reload} /> : null}
      {usd ? (
        <>
          <Card tone="mint">
            <Txt variant="label">{t('UI_BALANCE_AVAILABLE')}</Txt>
            <Txt variant="display">{money(usd)}</Txt>
          </Card>
          <Field label={t('UI_SEND_AMOUNT')} value={raw} onChangeText={setRaw} inputMode="decimal" maxLength={10} flag={flag} autoFocus />
        </>
      ) : null}
    </Screen>
  );
}
