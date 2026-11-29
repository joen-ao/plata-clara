import { z } from 'zod';

export const IncomeType = z.enum(['client', 'family', 'sale', 'salary']);
/** SPEC §4 F1: el expediente queda `pending_review` y lo acepta una persona. */
export const IncomeSourceStatus = z.enum(['pending_review', 'accepted', 'needs_info']);
export const TrustedContactStatus = z.enum(['active', 'pending_review']);
export const Relationship = z.enum(['sibling', 'parent', 'child', 'partner', 'other_family']);
export const Purpose = z.enum(['rent', 'food', 'education', 'health', 'general_support', 'other']);
export const Periodicity = z.enum(['one_off', 'weekly', 'biweekly', 'monthly', 'irregular']);
export const DocKind = z.enum([
  'contract',
  'invoice',
  'payslip',
  'sale_receipt',
  'chat_capture',
  'other',
]);

/** SPEC §4 F2 (manda sobre los nombres de F2: received/missing_item). */
export const HoldStatus = z.enum([
  'awaiting_docs',
  'submitted',
  'in_review',
  'more_info',
  'released',
  'rejected',
]);
export const PublicStep = z.enum(['submitted', 'in_review', 'more_info', 'released', 'rejected']);

export const CaseStatus = z.enum(['open', 'waiting_user', 'escalated', 'closed']);
/** SPEC §4 F3: Aprobar / Pedir más / Escalar / Rechazar. */
export const CaseDecision = z.enum(['approved', 'more_info', 'escalated', 'rejected']);

export const MovementDirection = z.enum(['in', 'out']);
export const MovementStatus = z.enum(['available', 'held', 'completed']);
export const Rail = z.enum(['ach', 'wire', 'p2p', 'internal', 'sim_local']);

export type IncomeType = z.infer<typeof IncomeType>;
export type HoldStatus = z.infer<typeof HoldStatus>;
export type PublicStep = z.infer<typeof PublicStep>;
export type CaseStatus = z.infer<typeof CaseStatus>;
export type CaseDecision = z.infer<typeof CaseDecision>;
