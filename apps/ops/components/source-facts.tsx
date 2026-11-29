import { COPY } from '@/lib/copy';
import { money } from '@/lib/format';
import type { IncomeSourceView } from '@/lib/schemas';
import { Facts } from './ui';

export function SourceFacts({ source: s }: { source: IncomeSourceView }) {
  return (
    <Facts
      items={[
        [COPY.inbox.cols.type, COPY.income[s.type]],
        [COPY.detail.payer, s.payer_name],
        ...(s.payer_country ? [[COPY.detail.country, s.payer_country] as [string, string]] : []),
        ...(s.relationship ? [[COPY.files.relationship, COPY.relationship[s.relationship]] as [string, string]] : []),
        ...(s.purpose ? [[COPY.files.purpose, COPY.purpose[s.purpose]] as [string, string]] : []),
        ...(s.amount_expected !== null ? [[COPY.files.expected, money({ value: s.amount_expected, currency: s.currency })] as [string, string]] : []),
        [COPY.field['periodicity'] ?? '', COPY.periodicity[s.periodicity]],
        ...(s.valid_from || s.valid_to ? [[COPY.files.validity, `${s.valid_from ?? '…'} a ${s.valid_to ?? '…'}`] as [string, string]] : []),
      ]}
    />
  );
}
