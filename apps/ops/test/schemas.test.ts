import { describe, expect, it } from 'vitest';
import { AiCaseSummary, ApprovalCodeReq, CaseDetailRes, DecisionReq, DemoEventReq, Discrepancy, ExpedienteReviewReq, RosReq } from '@/lib/schemas';
import { compared, duration, money } from '@/lib/format';

const doc = { doc_id: 'DOC_CONTRACT', fields: { payer_name: 'Brightline Studio LLC' } } as const;
const ID = '15000000-0000-4000-8000-000000000002';

describe('DecisionReq', () => {
  it('más documentos exige uno, y solo entonces', () => {
    expect(DecisionReq.safeParse({ decision: 'more_info', approval_code: '123456' }).success).toBe(false);
    expect(DecisionReq.safeParse({ decision: 'more_info', approval_code: '123456', requested_doc: doc }).success).toBe(true);
    expect(DecisionReq.safeParse({ decision: 'approved', approval_code: '123456', requested_doc: doc }).success).toBe(false);
  });
  it('las cuatro acciones del SPEC y ninguna otra', () => {
    for (const d of ['approved', 'escalated', 'rejected']) expect(DecisionReq.safeParse({ decision: d, approval_code: '000000' }).success).toBe(true);
    expect(DecisionReq.safeParse({ decision: 'released', approval_code: '000000' }).success).toBe(false);
  });
  it.each(['', '12345', '1234567', '12345a', undefined])('código %s inválido', (approval_code) => {
    expect(DecisionReq.safeParse({ decision: 'approved', approval_code }).success).toBe(false);
  });
  it('analyst_id no se acepta en el cuerpo', () => {
    expect(DecisionReq.safeParse({ decision: 'approved', approval_code: '123456', analyst_id: ID }).success).toBe(false);
    expect(ApprovalCodeReq.safeParse({ action: 'approved', analyst_id: ID }).success).toBe(false);
  });
  it('un documento con texto libre no pasa', () => {
    expect(DecisionReq.safeParse({ decision: 'more_info', approval_code: '123456', requested_doc: { doc_id: 'DOC_OTHER', fields: { text: 'x' } } }).success).toBe(false);
  });
});

describe('otros contratos', () => {
  it('el resumen de IA no admite recomendación ni puntaje', () => {
    const ok = { summary: 'x', checklist: [], noted_injection: false };
    expect(AiCaseSummary.safeParse(ok).success).toBe(true);
    expect(AiCaseSummary.safeParse({ ...ok, recommendation: 'approve' }).success).toBe(false);
    expect(AiCaseSummary.safeParse({ ...ok, score: 1 }).success).toBe(false);
  });
  it('el detalle no tiene por dónde llevar datos de cumplimiento', () => {
    expect(JSON.stringify(Object.keys(CaseDetailRes.shape))).not.toMatch(/ros|risk|flag|compliance/);
  });
  it('expedientes: solo aceptar o pedir corrección', () => {
    expect(ExpedienteReviewReq.safeParse({ income_source_id: ID, decision: 'accepted' }).success).toBe(true);
    expect(ExpedienteReviewReq.safeParse({ income_source_id: ID, decision: 'rejected' }).success).toBe(false);
  });
  it('ROS y eventos de demo', () => {
    expect(RosReq.safeParse({ case_id: ID, filed: 'sí' }).success).toBe(false);
    expect(DemoEventReq.safeParse({ type: 'reset' }).success).toBe(true);
    expect(DemoEventReq.safeParse({ type: 'release' }).success).toBe(false);
  });
  it('la discrepancia de moneda muestra la del documento aunque no sea conocida', () => {
    const d = Discrepancy.parse({ code: 'AMOUNT', doc_value: { value: 405, currency: 'EUR' }, movement_value: { value: 450, currency: 'USD' } });
    expect(compared(d.doc_value)).toBe('EUR 405');
    expect(d.user_acknowledged).toBe(false);
  });
});

describe('formato', () => {
  it('dinero y duración', () => {
    expect(money({ value: 450, currency: 'USD' })).toBe('US$450,00');
    expect(duration(192)).toBe('3 h 12 min');
    expect(duration(42)).toBe('42 min');
    expect(compared('2026-11')).toBe('noviembre de 2026');
  });
});
