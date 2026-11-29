import type { DocRequirement, HoldStatus, mobile } from '@plata-clara/core';
import type { z } from 'zod';
import type { IncomeDraft } from './drafts';

type Source = z.infer<typeof mobile.IncomeSourcePublic>;
type Hold = z.infer<typeof mobile.HoldsRes>['holds'][number];

/** Lo que la persona debe entregar ahora. */
export const docsToSend = (hold: Pick<Hold, 'status' | 'missing_item' | 'required_docs'>): DocRequirement[] =>
  hold.status === 'more_info' && hold.missing_item !== null ? [hold.missing_item] : hold.required_docs;
export const needsDocs = (status: HoldStatus): boolean => status === 'awaiting_docs' || status === 'more_info';

/** Una declaración alcanza solo si es lo único que se pide. */
export const acceptsDeclaration = (hold: Pick<Hold, 'status' | 'missing_item' | 'required_docs'>): boolean => {
  const docs = docsToSend(hold);
  return needsDocs(hold.status) && docs.length > 0 && docs.every((d) => d.doc_id === 'DOC_FAMILY_DECLARATION');
};

export type DeclarationPlan = { kind: 'use'; sources: Source[] } | { kind: 'fix'; source: Source } | { kind: 'new' };
/** Con declaración registrada se usa; si le falta un dato se corrige; si no hay, se dicta. */
export const declarationPlan = (sources: readonly Source[]): DeclarationPlan => {
  const family = sources.filter((s) => s.type === 'family');
  const usable = family.filter((s) => s.status !== 'needs_info');
  if (usable.length > 0) return { kind: 'use', sources: usable };
  return family[0] ? { kind: 'fix', source: family[0] } : { kind: 'new' };
};

export const correctionDraft = (s: Source, holdId?: string): IncomeDraft => ({
  type: s.type, replacesId: s.id, known: s, messageId: 'MSG_FILE_REVIEW', ...(holdId === undefined ? {} : { holdId }),
});
