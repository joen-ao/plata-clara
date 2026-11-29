import { useRouter } from 'expo-router';
import { useState } from 'react';
import { api } from '../lib/api';
import { correctionDraft, declarationPlan } from '../lib/declaration';
import { drafts } from '../lib/drafts';
import { useAction } from '../lib/hooks';
import { money, sourceMeta, sourceSummary } from '../lib/labels';
import { invalidate, useResource } from '../lib/resource';
import { t } from '../lib/t';
import { Button } from './Button';
import { Choice } from './Choice';
import { Row } from './Row';
import { ErrorNote, ErrorState, Skeleton } from './States';
import { Txt } from './Txt';

type Source = Parameters<typeof sourceSummary>[0];

export function SourceRow({ source, icon }: { source: Source; icon: 'doc' | 'person' | 'bag' | 'briefcase' }) {
  return (
    <Row
      icon={icon}
      title={source.payer_name}
      subtitle={sourceMeta(source)}
      end={
        source.amount_expected === null ? undefined : (
          <Txt variant="row" weight={700}>
            {money(source.amount_expected)}
          </Txt>
        )
      }
    />
  );
}

/** Retención familiar: la declaración ya registrada reemplaza el documento. Nada se envía sin su toque. */
export function DeclarationOptions({ holdId }: { holdId: string }) {
  const router = useRouter();
  const res = useResource('sources', ['sources'], api.incomeSources);
  const action = useAction();
  const [picked, setPicked] = useState<string | null>(null);
  if (res.loading) return <Skeleton rows={1} />;
  if (res.data === null) return <ErrorState id={res.error ?? 'MSG_GENERIC_ERROR'} onRetry={res.reload} />;

  const plan = declarationPlan(res.data.sources);
  if (plan.kind === 'new')
    return (
      <Button
        label={t('UI_HOLD_DECLARATION_NEW')}
        icon="mic"
        onPress={() => {
          drafts.income = { type: 'family', holdId, messageId: 'MSG_FILE_REVIEW' };
          router.push('/expediente/voz');
        }}
      />
    );
  if (plan.kind === 'fix')
    return (
      <>
        <SourceRow source={plan.source} icon="person" />
        <Txt weight={500} color="warn">
          {t('UI_SOURCE_NEEDS_INFO')}
        </Txt>
        <Button
          label={t('UI_SOURCE_FIX')}
          onPress={() => {
            drafts.income = correctionDraft(plan.source, holdId);
            router.push('/expediente/revisar');
          }}
        />
      </>
    );

  const [only] = plan.sources.length === 1 ? plan.sources : [];
  const chosen = only ?? plan.sources.find((s) => s.id === picked);
  const submit = () => {
    if (!chosen) return;
    action.run(async () => {
      await api.holdSubmit(holdId, { document_ids: [], declaration_ref: chosen.id });
      drafts.hold = null;
      invalidate('holds', 'notices');
      router.replace(`/retencion/${holdId}/enviado`);
    });
  };
  return (
    <>
      {only ? (
        <>
          <Txt variant="heading">{t('UI_HOLD_DECLARATION_TITLE')}</Txt>
          <SourceRow source={only} icon="person" />
        </>
      ) : (
        <Choice look="list" label={t('UI_HOLD_DECLARATION_PICK')} value={picked} onChange={setPicked} options={plan.sources.map((s) => ({ value: s.id as string, label: `${s.payer_name} · ${sourceSummary(s)}` }))} />
      )}
      {action.error ? <ErrorNote id={action.error} /> : null}
      <Button label={t('UI_HOLD_DECLARATION_USE')} busy={action.busy} disabled={!chosen} onPress={submit} />
    </>
  );
}
