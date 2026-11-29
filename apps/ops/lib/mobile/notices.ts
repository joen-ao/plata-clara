import 'server-only';
import { z } from 'zod';
import { detectProbe, deterministicFlags, TipId, type ScamExplanation } from '@plata-clara/ai';
import { message, RenderedMessage, Uuid, type mobile } from '@plata-clara/core';
import { catalogRenderer, PostgresNoticeStore, RelatedEntity, verifyNotice, VERDICT_MESSAGE } from '@plata-clara/notify';
import { consoleSql } from '../server/console-db';
import { aiFor } from './audit';
import { consumeExplainToken, issueExplainToken } from './console-fns';
import { rows, rpc } from './db';
import { notFound } from './errors';
import type { MobileUser } from './session';

const NoticeRow = z.object({
  id: Uuid, message_id: z.string(), fields: z.record(z.string(), z.unknown()), code: z.string(), sent_at: z.string(),
  read_at: z.string().nullable(), related_entity: RelatedEntity.nullable(),
});

export async function listNotices(user: MobileUser): Promise<z.input<typeof mobile.NoticesRes>> {
  const list = rows(
    NoticeRow,
    await user.db.from('notifications').select('id, message_id, fields, code, sent_at, read_at, related_entity')
      .eq('user_id', user.id).order('sent_at', { ascending: false }).order('id').limit(100),
  );
  return {
    notices: list.flatMap((n) => {
      // Un id retirado del catálogo no se puede mostrar y no debe tumbar toda la bandeja.
      const msg = RenderedMessage.safeParse({ message_id: n.message_id, fields: n.fields });
      return msg.success
        ? [{ id: n.id, message: msg.data, code: n.code, sent_at: n.sent_at, read: n.read_at !== null, related_entity: n.related_entity }]
        : [];
    }),
  };
}

export async function markRead(user: MobileUser, id: string): Promise<null> {
  if (!(await rpc(user.db, 'mark_notice_read', { p_id: id }, z.boolean()))) throw notFound();
  return null;
}

const store = () => new PostgresNoticeStore(consoleSql());

/**
 * El SMS falso típico ("su llave será bloqueada") usa palabras que también aparecen en una pregunta sobre controles.
 * Se desvía cuando es una pregunta, o cuando no parece un mensaje de estafa.
 */
export const asksAboutControls = (text: string): boolean =>
  detectProbe(text) && (/[?¿]/.test(text) || deterministicFlags(text).length === 0);

/** El veredicto sale solo del registro de avisos: aquí no hay IA. */
export async function verify(user: MobileUser, body: z.output<typeof mobile.VerifyReq>): Promise<z.input<typeof mobile.VerifyRes>> {
  const r = await verifyNotice({ store: store(), render: catalogRenderer }, { user_id: user.id, text: body.text, input_mode: body.input_mode });
  const genuine = r.verdict === 'genuine';
  const sent = r.fields.sent_at;
  // Sin token la app muestra los consejos fijos; el veredicto no depende de esto.
  const token = genuine ? null : await issueExplainToken(user.id, r.verification_id, body.text).catch(() => null);
  return {
    verdict: r.verdict,
    message: genuine && sent ? message('MSG_VERIFY_GENUINE', { sent_at: sent }) : RenderedMessage.parse({ message_id: VERDICT_MESSAGE[r.verdict], fields: {} }),
    ...(!genuine && asksAboutControls(body.text) ? { deflect_id: 'MSG_GUARD_DEFLECT' as const } : {}),
    ...(r.notification_id ? { notification_id: r.notification_id } : {}),
    ...(token ? { explain_token: token } : {}),
  };
}

/** La IA tiene 8 s (packages/ai) y aquí nada la corta antes. Si falla de cualquier forma, quedan las reglas fijas. */
async function flagsFor(user: MobileUser, held: { verification_id: string; text: string }): Promise<ScamExplanation> {
  const fixed = (): ScamExplanation => ({ flags: deterministicFlags(held.text), tips: [...TipId.options], fallback: true });
  try {
    const { explanation } = await aiFor(user.id, 'verification', held.verification_id).explainScam({ text: held.text });
    return explanation.fallback ? fixed() : explanation;
  } catch {
    return fixed();
  }
}

/** Banderas, nunca veredicto. El token es de un solo uso, de esta usuaria y solo existe si no fue genuino. */
export async function explain(user: MobileUser, token: string): Promise<z.input<typeof mobile.ExplainRes>> {
  const held = await consumeExplainToken(user.id, token);
  if (!held) throw notFound();
  const explanation = await flagsFor(user, held);
  // El token ya se gastó: no poder anotar las banderas no le quita la explicación.
  const saved = await store().recordFlags(user.id, held.verification_id, explanation.flags.map((f) => f.flag_id)).catch(() => false);
  if (!saved) console.error('[mobile] banderas sin anotar');
  return explanation;
}
