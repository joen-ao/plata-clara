import type { IncomeType, mobile } from '@plata-clara/core';
import type { z } from 'zod';

/** Datos entre pantallas, solo en memoria: nunca en la URL ni en disco. */
export interface IncomeDraft {
  type: z.infer<typeof IncomeType>;
  documentId?: string;
  extraction?: z.infer<typeof mobile.ExtractionPublic>;
  declaration?: z.infer<typeof mobile.DeclareRes>['declaration'];
  transcript?: string;
  /** Fuente en `needs_info` que se corrige y lo que ya se sabe de ella. */
  replacesId?: string;
  known?: z.infer<typeof mobile.IncomeSourcePublic>;
  /** Retención que espera esta declaración: al guardar se vuelve a ella. */
  holdId?: string;
  messageId: 'MSG_FILE_REVIEW' | 'MSG_FILE_UNREADABLE' | 'MSG_GUARD_DEFLECT';
}
export interface HoldDraft {
  holdId: string;
  /** Documento subido por cada requisito (posición). */
  documentIds: Record<number, string>;
  mismatch: Record<number, boolean>;
  last: z.infer<typeof mobile.HoldDocumentRes>;
  lastIndex: number;
}
interface Drafts {
  income: IncomeDraft | null;
  saved: { res: z.infer<typeof mobile.IncomeSourceRes>; holdId?: string } | null;
  hold: HoldDraft | null;
  verify: { text: string; result: z.infer<typeof mobile.VerifyRes> } | null;
  sendAmount: number | null;
  sent: z.infer<typeof mobile.RemittanceConfirmRes> | null;
  /** Dictado sembrado desde el panel de demo. */
  demoTranscript: string | null;
}
const empty = (): Drafts => ({ income: null, saved: null, hold: null, verify: null, sendAmount: null, sent: null, demoTranscript: null });

export const drafts: Drafts = empty();
export const clearDrafts = (): void => {
  Object.assign(drafts, empty());
};
