import 'server-only';
import { z } from 'zod';
import { Uuid } from '@plata-clara/core';
import { onIncomingMovement } from '../mobile/incoming-movement';
import type { DemoEventReq } from '../schemas';
import { consoleSql, resetDemo } from './console-db';
import type { DemoCaller } from './demo-gate';
import { FAKE_SMS, type FakeSms } from './demo-sms';
import { HttpError } from './http';
import { welcomeNotices } from './notices';

export const YORGELIS = '10000000-0000-4000-8000-000000000001';
const GEMELA = '10000000-0000-4000-8000-000000000002';

const log = async (type: string, by: string, payload: { [k: string]: string }) => {
  const sql = consoleSql();
  const [r] = await sql`select demo.log_event(${type}, ${by}, ${sql.json(payload)}) as id`;
  return Uuid.parse(r?.['id']);
};

export async function runDemoEvent(event: z.output<typeof DemoEventReq>, caller: DemoCaller): Promise<string> {
  const user = caller.userId ?? YORGELIS;
  switch (event.type) {
    case 'reset': {
      // Borra el estado de todas: no es un botón de la app.
      if (caller.userId) throw new HttpError(403, 'FORBIDDEN');
      const id = await resetDemo(caller.by);
      await welcomeNotices();
      return id;
    }
    case 'incoming_payment': {
      const [r] = await consoleSql()`select demo.incoming_payment(${user}, ${event.scenario}) as id`;
      const movement = Uuid.nullable().parse(r?.['id']);
      if (!movement) throw new HttpError(404, 'NOT_FOUND');
      await onIncomingMovement(user, movement);
      return log(event.type, caller.by, { scenario: event.scenario, user_id: user });
    }
    case 'hold': {
      const [r] = await consoleSql()`select demo.hold_payment(${user}) as id`;
      if (!r?.['id']) throw new HttpError(409, 'INVALID_STATE');
      return log(event.type, caller.by, { scenario: event.scenario, user_id: user });
    }
    case 'fake_sms':
      return log(event.type, caller.by, { scenario: event.scenario, user_id: user });
  }
}

const Inbox = z.array(
  z.object({ kind: z.enum(['fake', 'real']), scenario: z.string().nullable(), text: z.string().nullable(), at: z.iso.datetime({ offset: true }) }),
);
export async function smsInbox(user = YORGELIS) {
  const sql = consoleSql();
  const [r] = await sql`select demo.sms_inbox(${user}) as res`;
  const items = Inbox.parse(r?.['res']);
  // El "código robado" es un código real, pero de otra usuaria sintética.
  const [n] = await sql`select code from public.notices_for(${GEMELA}) limit 1`;
  const stolen = z.string().catch('LIMON-27').parse(n?.['code']);
  return items.flatMap((i) => {
    const text = i.kind === 'real' ? i.text : (FAKE_SMS[i.scenario as FakeSms] ?? null);
    return text ? [{ kind: i.kind, at: i.at, text: text.replace('LIMON-27', stolen) }] : [];
  });
}
