/**
 * Reglas F6 §4. Vive en un subpath (`@plata-clara/core/catalog-lint`) para que la lista
 * de palabras prohibidas no viaje en el bundle de la app.
 */
export interface LintableMessage {
  readonly text: string;
  readonly fields: Readonly<Record<string, string>>;
  readonly channels: readonly string[];
  readonly audience: string;
}

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Raíces (coinciden al inicio de una palabra, sin tildes). */
const FORBIDDEN_STEMS = ['riesg', 'sospech', 'alert', 'report', 'uiaf', 'umbral', 'limit', 'score', 'puntaj', 'sancion', 'lavad'];
/** Palabras completas: "ros" y "lista" son prefijos de palabras inocentes. */
const FORBIDDEN_WORDS = ['ros', 'lista', 'listas', 'listado', 'listados'];

/** Palabras prohibidas presentes en un texto. */
export const findForbiddenWords = (text: string): string[] =>
  (strip(text).match(/[a-z0-9]+/g) ?? []).filter(
    (w) => FORBIDDEN_WORDS.includes(w) || FORBIDDEN_STEMS.some((s) => w.startsWith(s)),
  );

export const containsUrl = (text: string): boolean => /:\/\/|www\.|[a-z0-9]\.[a-z]{2,}/i.test(strip(text));
export const containsPhone = (text: string): boolean => /(?:\d[\s().-]*){7,}/.test(text);

export const SMS_FOOTER = 'Belo nunca te pedirá datos ni códigos por mensaje';

/** Códigos de las reglas incumplidas por un mensaje. */
export const lintMessage = (id: string, m: LintableMessage): string[] => {
  const out: string[] = [];
  if (containsUrl(m.text)) out.push('URL');
  if (m.text.includes('@')) out.push('AT_SIGN');
  if (containsPhone(m.text)) out.push('PHONE');
  if (/whatsapp/i.test(m.text) && id !== 'FLAG_WHATSAPP') out.push('WHATSAPP');
  if (m.audience === 'user') out.push(...findForbiddenWords(m.text).map((w) => `FORBIDDEN_WORD:${w}`));
  const hasMoney = Object.values(m.fields).includes('money');
  // SPEC §8.2: sin montos en push ni SMS; F5: tampoco en la tarjeta familiar.
  for (const channel of ['push', 'sms', 'family_card']) {
    if (hasMoney && m.channels.includes(channel)) out.push(`MONEY_IN:${channel}`);
  }
  if (m.channels.includes('sms') && !m.text.includes(SMS_FOOTER)) out.push('SMS_FOOTER');
  if (m.channels.includes('family_card') && /revision|retencion|retenid|verificacion/.test(strip(m.text))) {
    out.push('CARD_MENTIONS_HOLD');
  }
  return out;
};
