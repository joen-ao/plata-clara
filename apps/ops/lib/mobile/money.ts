import 'server-only';
import { z } from 'zod';
import { AccountCurrency, message, Uuid, type mobile } from '@plata-clara/core';
import { beloPort } from '../server/belo';
import { createRemittancePreview } from './console-fns';
import { first, rows, rpc } from './db';
import { badRequest, conflict, MobileHttpError, notFound } from './errors';
import { trmOrNull } from './fx';
import type { MobileUser } from './session';

// F5 no usa IA. La plata solo se mueve en dos funciones SQL que corren con el JWT de la usuaria.

const AccountRow = z.object({ currency: AccountCurrency, balance_available: z.number(), balance_held: z.number() });
const Suggestion = z.object({ id: Uuid, percent: z.literal(10), amount: z.number(), currency: z.literal('USD') });

const savingsBalance = async (user: MobileUser) =>
  first(z.object({ balance: z.number() }), await user.db.from('savings_goals').select('balance').eq('user_id', user.id).limit(1))?.balance ?? 0;

export async function moneySummary(user: MobileUser): Promise<z.input<typeof mobile.MoneySummaryRes>> {
  const [accounts, savings, s] = await Promise.all([
    user.db.from('accounts').select('currency, balance_available, balance_held').eq('user_id', user.id).order('currency', { ascending: false }),
    savingsBalance(user),
    rpc(user.db, 'pending_save_suggestion', {}, Suggestion.nullable()),
  ]);
  return {
    balances: rows(AccountRow, accounts).map((a) => ({
      currency: a.currency,
      available: { value: a.balance_available, currency: a.currency },
      held: { value: a.balance_held, currency: a.currency },
    })),
    savings: { balance: { value: savings, currency: 'USD' } },
    pending_suggestion: s && { id: s.id, percent: s.percent, amount: { value: s.amount, currency: s.currency } },
  };
}

const MoneyError = z.object({
  ok: z.literal(false),
  error: z.enum(['FORBIDDEN', 'APPROVAL_REQUIRED', 'INVALID_INPUT', 'NOT_FOUND', 'INVALID_STATE', 'INSUFFICIENT_FUNDS', 'QUOTE_EXPIRED']),
});
function moneyError(code: z.infer<typeof MoneyError>['error']): MobileHttpError {
  switch (code) {
    case 'NOT_FOUND':
      return notFound();
    case 'INVALID_STATE':
      return conflict();
    case 'INSUFFICIENT_FUNDS':
      return conflict('MSG_INSUFFICIENT_FUNDS');
    case 'QUOTE_EXPIRED':
      return conflict('MSG_QUOTE_EXPIRED');
    case 'FORBIDDEN':
      return new MobileHttpError(401);
    default:
      return badRequest();
  }
}

const Saved = z.union([z.object({ ok: z.literal(true), accepted: z.boolean(), savings_balance: z.number() }), MoneyError]);

export async function confirmSavings(user: MobileUser, b: z.output<typeof mobile.SavingsConfirmReq>): Promise<z.input<typeof mobile.SavingsConfirmRes>> {
  const r = await rpc(user.db, 'apply_savings', { p_suggestion: b.suggestion_id, p_accept: b.accept, p_user_confirmed: b.user_confirmed }, Saved);
  if (!r.ok) throw moneyError(r.error);
  const savings_balance = { value: r.savings_balance, currency: 'USD' as const };
  if (!r.accepted) return { savings_balance };
  const s = first(z.object({ amount: z.number() }), await user.db.from('save_suggestions').select('amount').eq('user_id', user.id).eq('id', b.suggestion_id).limit(1));
  return { ...(s ? { message: message('MSG_SAVE_DONE', { amount: { value: s.amount, currency: 'USD' } }) } : {}), savings_balance };
}

/** Beneficiaria sintética del seed (F5 §9). */
const MOM = 'Carmen';

export async function previewRemittance(user: MobileUser, b: z.output<typeof mobile.RemittancePreviewReq>): Promise<z.input<typeof mobile.RemittancePreviewRes>> {
  if (Math.abs(b.amount_usd * 100 - Math.round(b.amount_usd * 100)) > 1e-6) throw badRequest();
  const [quote, trm] = await Promise.all([
    beloPort().previewTransfer(user.id, { from_currency: 'USD', to_currency: 'VES', amount: b.amount_usd, destination: { country: 'VE' } }),
    trmOrNull(user.db),
  ]);
  const saved = await createRemittancePreview({
    userId: user.id, previewId: quote.preview_id, amount: b.amount_usd, rate: quote.rate, fee: quote.fee, trm, expiresAt: quote.expires_at,
  });
  if (!saved.ok) throw moneyError(saved.error);
  return {
    preview_id: quote.preview_id,
    quote: message('MSG_SEND_QUOTE', {
      amount_usd: { value: b.amount_usd, currency: 'USD' },
      beneficiary_first_name: MOM,
      amount_ves: { value: quote.receive_amount, currency: 'VES' },
      fee: { value: quote.fee, currency: 'USD' },
    }),
    // Referencia pública; no entra en el cálculo. Sin dato real no se muestra nada.
    trm: trm && message('MSG_TRM_REFERENCE', { trm: trm.value, trm_date: trm.date }),
    expires_at: saved.expires_at,
    simulated: true,
  };
}

const Sent = z.union([z.object({ ok: z.literal(true), transfer_id: Uuid, status: z.literal('completed') }), MoneyError]);

export async function confirmRemittance(user: MobileUser, b: z.output<typeof mobile.RemittanceConfirmReq>): Promise<z.input<typeof mobile.RemittanceConfirmRes>> {
  const r = await rpc(user.db, 'apply_remittance', { p_preview: b.preview_id, p_user_confirmed: b.user_confirmed }, Sent);
  if (!r.ok) throw moneyError(r.error);
  return { transfer_id: r.transfer_id, status: r.status, message: message('MSG_SEND_DONE', { beneficiary_first_name: MOM }) };
}
