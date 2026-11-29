import { describe, expect, it } from 'vitest';
import { IncomeType } from '@plata-clara/core';
import { docOptionsFor, isAllowedDoc } from '@/lib/doc-options';
import { effectivePriority, elapsedMinutes, readDiscrepancies } from '@/lib/server/cases';

const facts = { required_docs: [], payer_name: 'Brightline Studio LLC', occurred_at: '2026-12-01T12:00:00Z' };

describe('lista fija de documentos', () => {
  it('cada tipo de ingreso tiene opciones', () => {
    for (const income_type of IncomeType.options) expect(docOptionsFor({ ...facts, income_type }).length).toBeGreaterThan(0);
  });
  it('cliente: factura y contrato; respeta el periodo que ya pedía la retención', () => {
    const required_docs = [{ doc_id: 'DOC_INVOICE_PERIOD', fields: { period: '2026-11', payer_name: 'Brightline Studio LLC' } }] as const;
    expect(docOptionsFor({ ...facts, required_docs, income_type: 'client' })).toEqual([
      ...required_docs,
      { doc_id: 'DOC_CONTRACT', fields: { payer_name: 'Brightline Studio LLC' } },
    ]);
  });
  it('rechaza un documento de otro tipo o con campos cambiados', () => {
    const options = docOptionsFor({ ...facts, income_type: 'client' });
    expect(isAllowedDoc({ doc_id: 'DOC_CONTRACT', fields: { payer_name: 'Brightline Studio LLC' } }, options)).toBe(true);
    expect(isAllowedDoc({ doc_id: 'DOC_CONTRACT', fields: { payer_name: 'Tu cuenta fue reportada' } }, options)).toBe(false);
    expect(isAllowedDoc({ doc_id: 'DOC_SALE_PROOF', fields: {} }, options)).toBe(false);
  });
});

describe('prioridad y reloj', () => {
  it('solo la antigüedad sube la prioridad', () => {
    expect(effectivePriority(2, 241, 240, 'open')).toBe(1);
    expect(effectivePriority(2, 240, 240, 'open')).toBe(2);
    expect(effectivePriority(3, 999, 240, 'closed')).toBe(3);
  });
  it('el reloj se detiene al cerrar', () => {
    expect(elapsedMinutes('2026-12-01T10:00:00Z', '2026-12-01T13:12:30Z')).toBe(192);
    expect(elapsedMinutes('2026-12-01T10:00:00Z', null, Date.parse('2026-12-01T10:05:00Z'))).toBe(5);
  });
  it('una discrepancia ilegible se muestra, no se esconde', () => {
    expect(readDiscrepancies([{ raro: true }])).toHaveLength(1);
    expect(readDiscrepancies(null)).toEqual([]);
  });
});
