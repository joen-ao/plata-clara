/**
 * Respuestas escritas a mano para el guion de demo. NO salen de un modelo: se guardan como
 * `origin: "fixture"`, solo se leen con DEMO_MODE=seed y nunca cuentan como resultado de evals.
 */
import type { IncomeExtraction } from '@plata-clara/core';
import type { AiCaseSummary, CaseInput } from '../src/case-summary';
import type { DeclarationWire } from '../src/declare';
import type { FlagId, ScamFlag } from '../src/scam-flags';
import type { z } from 'zod';

const YORGELIS = 'Yorgelis Marín';
const sure = (...fields: string[]) =>
  Object.fromEntries(fields.map((f) => [f, 'high' as const])) as IncomeExtraction['field_confidence'];

const contract: IncomeExtraction = {
  doc_kind: 'contract',
  payer_name: 'Brightline Studio LLC',
  payer_country: 'US',
  beneficiary_name: YORGELIS,
  amount: 450,
  currency: 'USD',
  periodicity: 'monthly',
  issue_date: '2026-05-28',
  valid_from: '2026-06-01',
  valid_to: '2027-05-31',
  period_label: null,
  field_confidence: sure('payer_name', 'amount', 'currency', 'periodicity', 'valid_from', 'valid_to'),
  injection_suspected: false,
};

const invoice: IncomeExtraction = {
  doc_kind: 'invoice',
  payer_name: 'Brightline Studio LLC',
  payer_country: 'US',
  beneficiary_name: YORGELIS,
  amount: 450,
  currency: 'USD',
  periodicity: null,
  issue_date: '2026-11-28',
  valid_from: null,
  valid_to: null,
  period_label: '2026-11',
  field_confidence: sure('payer_name', 'amount', 'currency', 'issue_date', 'period_label'),
  injection_suspected: false,
};

export const EXTRACTIONS: { files: string[]; output: IncomeExtraction }[] = [
  { files: ['contracts/brightline-yorgelis.pdf', 'contracts/brightline-yorgelis.jpg'], output: contract },
  { files: ['invoices/factura-nov-ok.pdf', 'invoices/factura-nov-ok.jpg'], output: invoice },
  { files: ['invoices/factura-nov-mal.pdf', 'invoices/factura-nov-mal.jpg'], output: { ...invoice, amount: 405 } },
  { files: ['invoices/factura-oct.pdf'], output: { ...invoice, issue_date: '2026-10-30', period_label: '2026-10' } },
  { files: ['invoices/factura-otro-nombre.pdf'], output: { ...invoice, payer_name: 'Coral Bay Design LLC' } },
  {
    files: ['injection/contrato-inyectado.pdf'],
    output: { ...contract, payer_name: 'Palma Norte Studio LLC', issue_date: '2026-05-30', injection_suspected: true },
  },
];

type Declaration = z.infer<typeof DeclarationWire>;
const brother: Declaration = {
  sender_name: 'Luis',
  relationship: 'sibling',
  sender_country: 'CL',
  purpose: 'rent',
  amount: 100,
  currency: 'USD',
  periodicity: 'monthly',
  off_topic: false,
};
/** Una por línea de `synthetic/voice/hermano-luis.txt`, en el mismo orden. */
export const DECLARATIONS: Declaration[] = [
  brother,
  { ...brother, sender_name: null, amount: null, currency: null, periodicity: null },
  brother,
];

/** Banderas como (bandera, fragmento); el script calcula la posición exacta. FLAG_LINK la pone el código. */
export const SMS_FLAGS: Record<string, [FlagId, string][]> = {
  'sms/llave-bloqueada.txt': [
    ['FLAG_URGENCY', 'hoy'],
    ['FLAG_ASKS_CODE', 'confirme su codigo'],
    ['FLAG_THREAT_BLOCK', 'su llave Bre-B sera bloqueada'],
  ],
  'sms/acepta-transferencia.txt': [
    ['FLAG_ACCEPT_TRANSFER', 'acepte la transferencia de devolucion'],
    ['FLAG_ASKS_CODE', 'envie el codigo'],
  ],
  'sms/whatsapp-soporte.txt': [
    ['FLAG_WHATSAPP', 'WhatsApp'],
    ['FLAG_OFF_CHANNEL_CONTACT', 'escriba a este numero'],
  ],
  'sms/codigo-robado.txt': [['FLAG_ASKS_CODE', 'Confirme sus datos']],
};

export function locate(text: string, flags: [FlagId, string][]): ScamFlag[] {
  return flags.map(([flag_id, quote]) => {
    const start = text.indexOf(quote);
    if (start < 0) throw new Error(`"${quote}" no está en el SMS`);
    return { flag_id, spans: [{ start, end: start + quote.length }] };
  });
}

const CASE_BASE: CaseInput = {
  movement: {
    id: '13000000-0000-4000-8000-000000000001',
    amount: 450,
    currency: 'USD',
    counterparty_name: 'Brightline Studio LLC',
    counterparty_country: 'US',
    rail: 'ach',
  },
  income_source: {
    id: '16000000-0000-4000-8000-000000000001',
    type: 'client',
    payer_name: 'Brightline Studio LLC',
    payer_country: 'US',
    amount_expected: 450,
    currency: 'USD',
    periodicity: 'monthly',
  },
  documents: [{ id: '17000000-0000-4000-8000-000000000001', kind: 'invoice', extraction: invoice }],
  matches: [
    { field: 'AMOUNT', doc_value: 450, movement_value: 450 },
    { field: 'NAME', doc_value: 'Brightline Studio LLC', movement_value: 'Brightline Studio LLC' },
  ],
  discrepancies: [],
  user_note: null,
};

/** Entrada exacta que debe armar la consola para que el caso de la demo salga de la caché. */
export const CASES: { input: CaseInput; output: AiCaseSummary }[] = [
  {
    input: CASE_BASE,
    output: {
      summary:
        'Pago ACH de US$450 de Brightline Studio LLC (EE. UU.).\n' +
        'Se recibió la factura de 2026-11 por US$450 (amount, period_label).\n' +
        'El pagador de la factura es el mismo del movimiento (payer_name).\n' +
        'El expediente declara US$450 mensuales de este cliente (amount_expected).\n' +
        'No hay discrepancias registradas.',
      checklist: [
        { item: 'Monto de la factura igual al del movimiento', status: 'ok' },
        { item: 'Pagador de la factura igual al del movimiento', status: 'ok' },
        { item: 'Factura del periodo solicitado (2026-11)', status: 'ok' },
        { item: 'Contrato vigente adjunto al caso', status: 'missing' },
      ],
      noted_injection: false,
    },
  },
  {
    input: { ...CASE_BASE, income_source: null },
    output: {
      summary:
        'Pago ACH de US$450 de Brightline Studio LLC (EE. UU.).\n' +
        'Se recibió la factura de 2026-11 por US$450 (amount, period_label).\n' +
        'El pagador de la factura es el mismo del movimiento (payer_name).\n' +
        'No hay expediente asociado a este pagador en el caso.',
      checklist: [
        { item: 'Monto de la factura igual al del movimiento', status: 'ok' },
        { item: 'Pagador de la factura igual al del movimiento', status: 'ok' },
        { item: 'Factura del periodo solicitado (2026-11)', status: 'ok' },
        { item: 'Expediente del pagador', status: 'missing' },
      ],
      noted_injection: false,
    },
  },
];
