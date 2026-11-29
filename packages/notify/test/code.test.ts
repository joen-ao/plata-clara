import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createNotifier, deriveCode, noticeSecretFromEnv, WORDLIST_ES } from '../src';
import { ME, MemoryStore, OTHER, render, SECRET } from './helpers';

const NOTICE = '16000000-0000-4000-8000-000000000001';

describe('lista de palabras', () => {
  it('512 únicas, 3–8 letras, sin tildes ni ñ, e incluye la del ejemplo', () => {
    expect(WORDLIST_ES).toHaveLength(512);
    expect(new Set(WORDLIST_ES).size).toBe(512);
    expect(WORDLIST_ES.filter((w) => !/^[a-z]{3,8}$/.test(w))).toEqual([]);
    expect(WORDLIST_ES).toContain('mango');
  });
  it('sin palabras que suenen a retención, plata o sospecha', () => {
    expect(WORDLIST_ES.filter((w) => /^(banco|cuenta|llave|plata|riesgo|alerta|sapo|robo|deuda|mora|codigo|bloqueo)$/.test(w))).toEqual([]);
  });
});

describe('deriveCode', () => {
  it('estable, y distinto con otro secreto, usuaria o aviso', () => {
    const code = deriveCode(SECRET, ME, NOTICE);
    expect(deriveCode(SECRET, ME, NOTICE)).toBe(code);
    expect(deriveCode('b2'.repeat(32), ME, NOTICE)).not.toBe(code);
    expect(deriveCode(SECRET, OTHER, NOTICE)).not.toBe(code);
    expect(deriveCode(SECRET, ME, NOTICE, 1)).not.toBe(code);
  });
  it('siempre con el formato del catálogo', () => {
    for (let i = 0; i < 2000; i++) expect(deriveCode(SECRET, ME, randomUUID())).toMatch(/^[A-Z]{3,8}-[1-9]\d$/);
  });
  it('exige un secreto de 32 bytes y no lo muestra en el error', () => {
    expect(() => deriveCode('corto', ME, NOTICE)).toThrow();
    expect(() => noticeSecretFromEnv({ NOTICE_HMAC_SECRET: 'valor-malo' })).toThrow(/^(?!.*valor-malo).*NOTICE_HMAC_SECRET/);
    expect(noticeSecretFromEnv({ NOTICE_HMAC_SECRET: SECRET })).toBe(SECRET);
  });
  it('colisión forzada: reintenta con sufijo', async () => {
    const store = new MemoryStore();
    store.insertErrors = ['CODE_TAKEN', 'CODE_TAKEN'];
    const { notification } = await createNotifier({ store, render, secret: SECRET, newId: () => NOTICE }).send({
      user_id: ME, message_id: 'MSG_NOTICES_EMPTY', fields: {}, channels: ['in_app', 'sms'],
    });
    expect(notification.code).toBe(deriveCode(SECRET, ME, NOTICE, 2));
    expect(notification.rendered_sms).toContain(notification.code);
  });
  it('sin códigos libres falla en vez de repetir uno', async () => {
    const store = new MemoryStore();
    store.insertErrors = Array.from({ length: 20 }, () => 'CODE_TAKEN' as const);
    await expect(createNotifier({ store, render, secret: SECRET }).send({
      user_id: ME, message_id: 'MSG_NOTICES_EMPTY', fields: {}, channels: ['in_app'],
    })).rejects.toMatchObject({ code: 'INTERNAL' });
    expect(store.rows).toHaveLength(0);
  });
});
