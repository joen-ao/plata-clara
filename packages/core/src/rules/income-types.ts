import type { IncomeType } from '../schemas/enums';
import type { DocRequirement } from '../schemas/holds';
import { bogotaMonth, shiftMonth } from '../time';

export interface RequiredDocsContext {
  payer_name: string;
  occurred_at: string;
}

/** Documentos fijos por tipo de ingreso. Función pura, sin ninguna entrada de riesgo. */
export const requiredDocsFor = (incomeType: IncomeType, ctx: RequiredDocsContext): DocRequirement[] => {
  // Mes anterior al del pago, en hora de Bogotá.
  const period = shiftMonth(bogotaMonth(ctx.occurred_at), -1);
  const payer_name = ctx.payer_name.trim().slice(0, 80);
  switch (incomeType) {
    case 'client':
      return [{ doc_id: 'DOC_INVOICE_PERIOD', fields: { period, payer_name } }];
    case 'salary':
      return [{ doc_id: 'DOC_PAYSLIP_PERIOD', fields: { period } }];
    case 'family':
      return [{ doc_id: 'DOC_FAMILY_DECLARATION', fields: {} }];
    case 'sale':
      return [{ doc_id: 'DOC_SALE_PROOF', fields: {} }];
  }
};

/** Minutos. Valores de demo (F2 §9): no son una promesa de Belo. */
export const ETA_BY_INCOME_TYPE: Readonly<Record<IncomeType, number>> = {
  client: 240,
  salary: 240,
  family: 360,
  sale: 360,
};
