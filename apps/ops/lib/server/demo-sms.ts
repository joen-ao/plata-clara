import 'server-only';

/** Copias de synthetic/sms/*.txt (un test las compara): Vercel no incluye esos archivos. */
export const FAKE_SMS = {
  llave_bloqueada: 'BELO: su llave Bre-B sera bloqueada hoy. Ingrese a http://belo-verifica.test y confirme su codigo',
  acepta_transferencia: 'Belo le informa: acepte la transferencia de devolucion de $350.000 y envie el codigo que le llego',
  whatsapp_soporte: 'Soporte Belo por WhatsApp: su cuenta tiene un problema, escriba a este numero',
  codigo_robado: 'Belo: su pago fue recibido. Codigo LIMON-27. Confirme sus datos para continuar',
} as const;
export type FakeSms = keyof typeof FAKE_SMS;
