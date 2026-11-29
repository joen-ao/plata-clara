import { renderReceived, type RenderedMessage } from '@plata-clara/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Choice } from '../../../components/Choice';
import { Screen } from '../../../components/Screen';
import { ErrorNote, ErrorState, Skeleton } from '../../../components/States';
import { Success } from '../../../components/Success';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { useAction } from '../../../lib/hooks';
import { money } from '../../../lib/labels';
import { invalidate, useResource } from '../../../lib/resource';
import { useSession } from '../../../lib/session';
import { t, tOr } from '../../../lib/t';
import { answered } from '../../../lib/use-answered';

const NEW_SOURCE = 'new';

export default function PagadorInesperado() {
  const router = useRouter();
  const { userId } = useSession();
  const { movementId } = useLocalSearchParams<{ movementId: string }>();
  const movements = useResource('movements', ['movements'], api.movements);
  const sources = useResource('sources', ['sources'], api.incomeSources);
  const action = useAction();
  const [picking, setPicking] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const [result, setResult] = useState<RenderedMessage | null>(null);
  const movement = movements.data?.movements.find((m) => m.id === movementId);
  const options = [...(sources.data?.sources ?? []).map((s) => ({ value: s.id as string, label: s.payer_name as string })), { value: NEW_SOURCE, label: t('UI_PAYER_NO_SOURCE') }];

  const answer = (known: boolean) =>
    action.run(async () => {
      const res = await api.contactFromMovement({ movement_id: movementId, income_source_id: known && source !== null && source !== NEW_SOURCE ? source : null, known });
      if (userId !== null) void answered.add(userId, movementId);
      setResult(res.message);
      invalidate('sources', 'movements', 'notices');
    });

  if (result)
    return (
      <Screen>
        {result.message_id === 'MSG_PAYER_UNKNOWN' ? (
          <Card tone="warn">
            <Txt variant="heading" accessibilityRole="alert" color="warn">
              {renderReceived(result)}
            </Txt>
          </Card>
        ) : (
          <Success text={renderReceived(result)} />
        )}
        <Button label={t('UI_GO_HOME')} onPress={() => router.dismissTo('/')} />
      </Screen>
    );

  return (
    <Screen title={t('UI_PAYER_TITLE')} back>
      {movements.loading ? <Skeleton rows={2} /> : null}
      {movements.data === null && movements.error ? <ErrorState id={movements.error} onRetry={movements.reload} /> : null}
      {movements.data && !movement ? <ErrorState id="MSG_GENERIC_ERROR" onRetry={movements.reload} /> : null}
      {movement ? (
        <Card>
          <Txt variant="display">{money(movement.amount)}</Txt>
          <Txt variant="heading" accessibilityRole="text">
            {movement.payer_known ? t('UI_PAYER_RESOLVED') : tOr('MSG_PAYER_UNEXPECTED', { payer_name: movement.counterparty_name }, t('UI_PAYER_UNEXPECTED'))}
          </Txt>
          <Txt variant="small" color="soft">
            {t('UI_DATETIME', { when: movement.occurred_at })}
          </Txt>
        </Card>
      ) : null}
      {action.error ? <ErrorNote id={action.error} /> : null}
      {movement && !movement.payer_known && picking ? (
        <>
          {sources.loading ? <Skeleton rows={1} /> : null}
          {sources.data === null && sources.error ? <ErrorState id={sources.error} onRetry={sources.reload} /> : null}
          {sources.data ? <Choice label={t('UI_PAYER_PICK')} options={options} value={source} onChange={setSource} /> : null}
          <Button label={t('UI_PAYER_ADD')} disabled={source === null} busy={action.busy} onPress={() => answer(true)} />
        </>
      ) : null}
      {movement && !movement.payer_known && !picking ? (
        <>
          <Button label={t('UI_PAYER_ADD')} icon="person" onPress={() => setPicking(true)} />
          <Button label={t('UI_PAYER_NOT_KNOWN')} tone="secondary" busy={action.busy} onPress={() => answer(false)} />
        </>
      ) : null}
      {movement?.payer_known ? <Button label={t('UI_GO_HOME')} onPress={() => router.dismissTo('/')} /> : null}
    </Screen>
  );
}
