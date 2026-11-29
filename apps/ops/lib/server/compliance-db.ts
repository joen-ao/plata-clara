import 'server-only';
import postgres from 'postgres';
import { HttpError } from './http';

// Rol `pc_compliance`. ESTE MÓDULO SOLO LO IMPORTA app/api/console/demo/ros/route.ts
// (lo comprueba test/segregation.test.ts). Escribe únicamente el registro segregado.
const store = globalThis as { __pcCompliance?: postgres.Sql };
function sql() {
  const url = process.env['COMPLIANCE_DATABASE_URL'];
  if (!url) throw new HttpError(500, 'INTERNAL');
  return (store.__pcCompliance ??= postgres(url, { max: 1, prepare: false, onnotice: () => undefined }));
}

export async function readRos(caseId: string): Promise<boolean> {
  const [r] = await sql()`select status from compliance.ros_status where case_id = ${caseId}`;
  if (!r) throw new HttpError(404, 'NOT_FOUND');
  return r['status'] === 'filed';
}

/** Solo actualiza: el seed crea la fila del gemelo, así el interruptor no alcanza otros casos. */
export async function writeRos(caseId: string, filed: boolean, analystId: string): Promise<void> {
  const rows = await sql()`update compliance.ros_status
    set status = ${filed ? 'filed' : 'none'}, updated_by = ${analystId}, updated_at = now()
    where case_id = ${caseId} returning case_id`;
  if (rows.length === 0) throw new HttpError(404, 'NOT_FOUND');
}
