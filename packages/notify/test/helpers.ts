import type { Notification, NoticeStore, RenderMessage } from '../src';
import { catalogRenderer } from '../src';

export const SECRET = 'a1'.repeat(32);
export const ME = '10000000-0000-4000-8000-000000000001';
export const OTHER = '10000000-0000-4000-8000-000000000002';
export const render: RenderMessage = catalogRenderer;

export class MemoryStore implements NoticeStore {
  rows: Notification[] = [];
  verifications: Parameters<NoticeStore['recordVerification']>[0][] = [];
  insertErrors: ('CODE_TAKEN' | 'DUPLICATE' | 'NOT_FOUND')[] = [];

  async insert(n: Parameters<NoticeStore['insert']>[0]) {
    const forced = this.insertErrors.shift();
    if (forced) return { ok: false as const, error: forced };
    if (this.rows.some((r) => r.user_id === n.user_id && r.code === n.code)) return { ok: false as const, error: 'CODE_TAKEN' as const };
    const sent_at = '2026-12-03T15:14:00.000Z';
    this.rows.push({ ...n, sent_at, read_at: null });
    return { ok: true as const, sent_at };
  }
  async findByCodes(userId: string, codes: readonly string[]) {
    return this.rows.filter((r) => r.user_id === userId && codes.includes(r.code));
  }
  async list(userId: string) {
    return this.rows.filter((r) => r.user_id === userId);
  }
  async recordVerification(v: Parameters<NoticeStore['recordVerification']>[0]) {
    if (this.verifications.length >= 20) return { ok: false as const, error: 'RATE_LIMITED' as const };
    this.verifications.push(v);
    return { ok: true as const, id: ME };
  }
  async recordFlags() {
    return true;
  }
}
