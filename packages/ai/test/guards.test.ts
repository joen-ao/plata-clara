import { describe, expect, it } from 'vitest';
import { isNeutralCaseText } from '../src/guards';

describe('el resumen no recomienda', () => {
  it.each([
    'El caso debería ser aprobado', 'Puede ser liberado', 'Se aconseja dar visto bueno', 'Conviene aprobarlo', 'Ya está aprobada',
    'Recomiendo liberación inmediata', 'Amerita escalamiento', 'Se autoriza el pago', 'This should be released', 'Desbloquear la plata',
    'Riesgo bajo', 'Es legítimo', 'Debe ser rechazada',
  ])('%s', (t) => expect(isNeutralCaseText(t)).toBe(false));
  it.each([
    'Se recibió una factura de Brightline Studio LLC por US$450 de noviembre de 2026.',
    'El monto del documento (US$405) no coincide con el pago (US$450).',
    'El pago procede de Estados Unidos y el pagador coincide.',
  ])('neutral: %s', (t) => expect(isNeutralCaseText(t)).toBe(true));
});
