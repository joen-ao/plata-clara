import { Redirect, useRouter } from 'expo-router';
import { Fragment, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Choice } from '../../../components/Choice';
import { Field } from '../../../components/Field';
import { Screen } from '../../../components/Screen';
import { Deflect, ErrorNote } from '../../../components/States';
import { Txt } from '../../../components/Txt';
import { api } from '../../../lib/api';
import { drafts, type IncomeDraft } from '../../../lib/drafts';
import { hapticSuccess } from '../../../lib/feedback';
import { useAction } from '../../../lib/hooks';
import { buildIncomeRequest, fieldsFor, initialForm, toComplete, type FormField, type IncomeForm } from '../../../lib/income-form';
import { COUNTRIES, countryLabel, periodicityLabel, purposeLabel, relationshipLabel } from '../../../lib/labels';
import { invalidate } from '../../../lib/resource';
import { t } from '../../../lib/t';

const NAME_LABEL = { client: 'UI_FIELD_PAYER', salary: 'UI_FIELD_PAYER', family: 'UI_FIELD_SENDER', sale: 'UI_FIELD_BUYER' } as const;
const RELATIONSHIPS = ['sibling', 'parent', 'child', 'partner', 'other_family'] as const;
const PURPOSES = ['rent', 'food', 'education', 'health', 'general_support', 'other'] as const;
const PERIODS = ['monthly', 'biweekly', 'weekly', 'one_off', 'irregular'] as const;

/** Campos cortos que van de a dos. */
const PAIRS: Partial<Record<FormField, FormField>> = { amount: 'currency', valid_from: 'valid_to' };
const lines = (fields: readonly FormField[]): (readonly [FormField, FormField?])[] =>
  fields.flatMap((f, i): (readonly [FormField, FormField?])[] => {
    const prev = fields[i - 1];
    if (prev !== undefined && PAIRS[prev] === f) return [];
    const next = fields[i + 1];
    return [next !== undefined && PAIRS[f] === next ? [f, next] : [f]];
  });

export default function Revisar() {
  const draft = drafts.income;
  if (draft === null) return <Redirect href="/expediente/nuevo" />;
  return <ReviewForm draft={draft} />;
}

function ReviewForm({ draft }: { draft: IncomeDraft }) {
  const router = useRouter();
  const action = useAction();
  const [form, setForm] = useState<IncomeForm>(() => initialForm(draft));
  const [pending] = useState(() => toComplete(draft, form));
  const [invalid, setInvalid] = useState<ReadonlySet<FormField>>(new Set());
  const [touched, setTouched] = useState<ReadonlySet<FormField>>(new Set());

  const set = <K extends FormField>(key: K) => (value: IncomeForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setTouched((s) => new Set(s).add(key));
    setInvalid((s) => new Set([...s].filter((x) => x !== key)));
  };
  const flag = (key: FormField): string | undefined => {
    if (invalid.has(key)) return form[key] === null || form[key] === '' ? t('MSG_FILE_FIELD_MISSING') : t('UI_FIELD_CHECK');
    return pending.has(key) && !touched.has(key) ? t('MSG_FILE_FIELD_MISSING') : undefined;
  };
  const save = () => {
    const req = buildIncomeRequest(draft, form);
    if (!req.ok) return setInvalid(req.fields);
    action.run(async () => {
      const res = await api.createIncomeSource(req.body);
      drafts.saved = { res, ...(draft.holdId === undefined ? {} : { holdId: draft.holdId }) };
      drafts.income = null;
      invalidate('sources', 'movements');
      void hapticSuccess();
      router.replace('/expediente/listo');
    });
  };
  const countries = form.payer_country !== null && !COUNTRIES.includes(form.payer_country) ? [form.payer_country, ...COUNTRIES] : COUNTRIES;

  const render: Record<FormField, () => ReactNode> = {
    payer_name: () => <Field label={t(NAME_LABEL[draft.type])} value={form.payer_name} onChangeText={set('payer_name')} maxLength={80} flag={flag('payer_name')} autoCapitalize="words" />,
    payer_country: () => (
      <Choice compact label={t('UI_FIELD_COUNTRY')} value={form.payer_country} onChange={set('payer_country')} flag={flag('payer_country')} options={countries.map((c) => ({ value: c, label: countryLabel(c) }))} />
    ),
    relationship: () => (
      <Choice compact label={t('UI_FIELD_RELATIONSHIP')} value={form.relationship} onChange={set('relationship')} flag={flag('relationship')} options={RELATIONSHIPS.map((r) => ({ value: r, label: relationshipLabel(r) }))} />
    ),
    purpose: () => <Choice compact label={t('UI_FIELD_PURPOSE')} value={form.purpose} onChange={set('purpose')} flag={flag('purpose')} options={PURPOSES.map((p) => ({ value: p, label: purposeLabel(p) }))} />,
    amount: () => <Field label={t('UI_FIELD_AMOUNT')} value={form.amount} onChangeText={set('amount')} inputMode="decimal" flag={flag('amount')} />,
    currency: () => (
      <Choice
        compact
        half
        label={t('UI_FIELD_CURRENCY')}
        value={form.currency}
        onChange={set('currency')}
        flag={flag('currency')}
        options={[{ value: 'USD', label: t('UI_CURRENCY_USD') }, { value: 'COP', label: t('UI_CURRENCY_COP') }]}
      />
    ),
    periodicity: () => (
      <Choice compact label={t('UI_FIELD_PERIODICITY')} value={form.periodicity} onChange={set('periodicity')} flag={flag('periodicity')} options={PERIODS.map((p) => ({ value: p, label: periodicityLabel(p) }))} />
    ),
    valid_from: () => (
      <Field
        label={t(draft.type === 'sale' ? 'UI_FIELD_DATE' : 'UI_FIELD_VALID_FROM')}
        hint={t('UI_FIELD_DATE_HINT')}
        value={form.valid_from}
        onChangeText={set('valid_from')}
        maxLength={10}
        flag={flag('valid_from')}
      />
    ),
    valid_to: () => <Field label={t('UI_FIELD_VALID_TO')} hint={t('UI_FIELD_DATE_HINT')} value={form.valid_to} onChangeText={set('valid_to')} maxLength={10} flag={flag('valid_to')} />,
  };

  return (
    <Screen
      title={t('UI_REVIEW_TITLE')}
      back
      footer={
        <>
          {action.error ? <ErrorNote id={action.error} /> : null}
          <Button label={t('UI_REVIEW_SAVE')} busy={action.busy} onPress={save} />
        </>
      }
    >
      {draft.messageId === 'MSG_FILE_REVIEW' ? (
        <Txt color="soft">{t('MSG_FILE_REVIEW')}</Txt>
      ) : draft.messageId === 'MSG_GUARD_DEFLECT' ? (
        <Deflect id={draft.messageId} />
      ) : (
        <Card tone="warn">
          <Txt weight={500} color="warn" accessibilityRole="alert">
            {t(draft.messageId)}
          </Txt>
        </Card>
      )}
      <Card style={styles.form}>
        {lines(fieldsFor(draft.type)).map(([first, second]) =>
          second === undefined ? (
            <Fragment key={first}>{render[first]()}</Fragment>
          ) : (
            <View key={first} style={styles.pair}>
              <View style={styles.half}>{render[first]()}</View>
              <View style={styles.half}>{render[second]()}</View>
            </View>
          ),
        )}
      </Card>
    </Screen>
  );
}
const styles = StyleSheet.create({ form: { gap: 18 }, pair: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 18 }, half: { flexGrow: 1, flexShrink: 1, flexBasis: 110 } });
