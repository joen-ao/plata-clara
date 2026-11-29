import type { CatalogId, DocRequirement, IncomeSourceStatus, IncomeType, mobile, MovementStatus, Money, Periodicity, Purpose, Relationship, TrustedContactStatus } from '@plata-clara/core';
import type { z } from 'zod';
import { t, tOr } from './t';

type V<T extends z.ZodType> = z.infer<T>;
const label = <K extends string>(map: Record<K, CatalogId>) => (key: K): string => t(map[key] as 'UI_RETRY');

export const typeLabel = label<V<typeof IncomeType>>({ client: 'UI_TYPE_CLIENT', family: 'UI_TYPE_FAMILY', sale: 'UI_TYPE_SALE', salary: 'UI_TYPE_SALARY' });
export const typeHint = label<V<typeof IncomeType>>({ client: 'UI_TYPE_CLIENT_HINT', family: 'UI_TYPE_FAMILY_HINT', sale: 'UI_TYPE_SALE_HINT', salary: 'UI_TYPE_SALARY_HINT' });
export const sourceStatus = label<V<typeof IncomeSourceStatus>>({ pending_review: 'MSG_FILE_UNDER_REVIEW', accepted: 'UI_SOURCE_ACCEPTED', needs_info: 'UI_SOURCE_NEEDS_INFO' });
export const contactStatus = label<V<typeof TrustedContactStatus>>({ active: 'UI_CONTACT_ACTIVE', pending_review: 'MSG_FILE_UNDER_REVIEW' });
export const movementStatus = label<V<typeof MovementStatus>>({ available: 'UI_MOVEMENT_AVAILABLE', held: 'UI_MOVEMENT_HELD', completed: 'UI_MOVEMENT_COMPLETED' });
export const purposeLabel = label<V<typeof Purpose>>({
  rent: 'UI_PURPOSE_RENT', food: 'UI_PURPOSE_FOOD', education: 'UI_PURPOSE_EDUCATION', health: 'UI_PURPOSE_HEALTH', general_support: 'UI_PURPOSE_GENERAL_SUPPORT', other: 'UI_PURPOSE_OTHER',
});
export const periodicityLabel = label<V<typeof Periodicity>>({
  one_off: 'UI_PERIODICITY_ONE_OFF', weekly: 'UI_PERIODICITY_WEEKLY', biweekly: 'UI_PERIODICITY_BIWEEKLY', monthly: 'UI_PERIODICITY_MONTHLY', irregular: 'UI_PERIODICITY_IRREGULAR',
});
export const relationshipLabel = (relationship: V<typeof Relationship>): string => {
  const s = t('UI_RELATIONSHIP', { relationship });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const COUNTRY = {
  US: 'UI_COUNTRY_US', CL: 'UI_COUNTRY_CL', CO: 'UI_COUNTRY_CO', VE: 'UI_COUNTRY_VE', ES: 'UI_COUNTRY_ES', MX: 'UI_COUNTRY_MX',
  AR: 'UI_COUNTRY_AR', PE: 'UI_COUNTRY_PE', EC: 'UI_COUNTRY_EC', PA: 'UI_COUNTRY_PA', BR: 'UI_COUNTRY_BR', CA: 'UI_COUNTRY_CA',
} as const satisfies Record<string, CatalogId>;
export const COUNTRIES: readonly string[] = Object.keys(COUNTRY);
/** Un país fuera de la selección se muestra con su código ISO, que es dato de la persona. */
export const countryLabel = (iso2: string): string => (Object.hasOwn(COUNTRY, iso2) ? t(COUNTRY[iso2 as keyof typeof COUNTRY]) : iso2);

export const docLabel = (doc: DocRequirement): string => {
  const fallback = t('UI_DOC_FALLBACK');
  switch (doc.doc_id) {
    case 'DOC_INVOICE_PERIOD':
      return tOr(doc.doc_id, doc.fields, fallback);
    case 'DOC_CONTRACT':
      return tOr(doc.doc_id, doc.fields, fallback);
    case 'DOC_PAYSLIP_PERIOD':
      return tOr(doc.doc_id, doc.fields, fallback);
    case 'DOC_FAMILY_DECLARATION':
    case 'DOC_SALE_PROOF':
      return t(doc.doc_id);
  }
};

/** Los montos del catálogo no llevan signo; la dirección la da la pantalla. */
export const money = (amount: Money): string => tOr('UI_AMOUNT', { amount: { ...amount, value: Math.abs(amount.value) } }, '');

/** "Chile · US$100,00 · Cada mes", con lo que haya. */
export const sourceSummary = (s: V<typeof mobile.IncomeSourcePublic>): string =>
  [s.payer_country === null ? null : countryLabel(s.payer_country), s.amount_expected === null ? null : money(s.amount_expected), periodicityLabel(s.periodicity)].filter((x) => x !== null).join(' · ');

/** Lo mismo sin el monto, que va aparte. */
export const sourceMeta = (s: V<typeof mobile.IncomeSourcePublic>): string =>
  [s.payer_country === null ? null : countryLabel(s.payer_country), periodicityLabel(s.periodicity)].filter((x) => x !== null).join(' · ');
