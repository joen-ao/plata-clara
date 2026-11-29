import type { BeloToolInput, BeloToolOutput, HoldPublicView } from '@plata-clara/core';

export interface BeloBackend {
  getBalances(userRef: string): Promise<BeloToolOutput<'belo_get_balances'>>;
  listTransactions(
    i: BeloToolInput<'belo_list_transactions'>,
  ): Promise<BeloToolOutput<'belo_list_transactions'>>;
  getTransaction(i: BeloToolInput<'belo_get_transaction'>): Promise<BeloToolOutput<'belo_get_transaction'>>;
  previewTransfer(
    i: BeloToolInput<'belo_preview_transfer'>,
  ): Promise<BeloToolOutput<'belo_preview_transfer'>>;
  getHoldStatus(i: BeloToolInput<'belo_get_hold_status'>): Promise<HoldPublicView>;
  submitCaseDocs(
    i: BeloToolInput<'belo_submit_case_docs'>,
  ): Promise<BeloToolOutput<'belo_submit_case_docs'>>;
  caseDecision(i: BeloToolInput<'belo_case_decision'>): Promise<BeloToolOutput<'belo_case_decision'>>;
  getCaseTimeline(
    i: BeloToolInput<'belo_get_case_timeline'>,
  ): Promise<BeloToolOutput<'belo_get_case_timeline'>>;
}
