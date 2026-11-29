import { describe, expect, it } from 'vitest';
import { createNotifier, findSpokenCodes, verifyNotice, type Notification } from '../src';
import { ME, MemoryStore, OTHER, render, SECRET } from './helpers';

const NOTICE = '16000000-0000-4000-8000-000000000001';
async function setup(code = 'MANGO-42') {
  const store = new MemoryStore();
  const n = createNotifier({ store, render, secret: SECRET, newId: () => NOTICE });
  await n.send({ user_id: ME, message_id: 'MSG_NOTICES_EMPTY', fields: {}, channels: ['in_app', 'sms'] });
  const [row] = store.rows;
  if (!row) throw new Error('sin aviso');
  const mine: Notification = { ...row, code, rendered_sms: render('MSG_SMS_GENERIC', { notice_code: code }, 'sms') };
  store.rows = [mine];
  const asked: (readonly string[])[] = [];
  const find = store.findByCodes.bind(store);
  store.findByCodes = (u, c) => (asked.push(c), find(u, c));
  const say = async (text: string, input_mode: 'voice' | 'paste' = 'voice', user_id = ME) =>
    (await verifyNotice({ store, render }, { user_id, text, input_mode })).verdict;
  return { store, mine, sms: mine.rendered_sms ?? '', say, asked };
}

describe('código dictado', () => {
  it('con cifras o con palabras, en mayúsculas o con la puntuación del dictado', async () => {
    const { say } = await setup();
    for (const t of ['mango 42', 'Mango 42.', 'MANGO, 42', 'mango cuarenta y dos', 'Mango cuarenta y dos.', '¿Mango 42?', 'mango-42', 'mango guion 42', 'mango guión cuarenta y dos']) {
      expect(await say(t), t).toBe('genuine');
    }
  });
  it.each([
    [10, 'diez'], [11, 'once'], [15, 'quince'], [16, 'dieciséis'], [19, 'diecinueve'], [20, 'veinte'], [21, 'veintiuno'], [22, 'veintidós'],
    [23, 'veintitrés'], [26, 'veintiséis'], [29, 'veintinueve'], [30, 'treinta'], [31, 'treinta y uno'], [57, 'cincuenta y siete'],
    [68, 'sesenta y ocho'], [74, 'setenta y cuatro'], [80, 'ochenta'], [99, 'noventa y nueve'],
  ])('%i se dice "%s"', async (n, words) => {
    const { say } = await setup(`MANGO-${n}`);
    expect(await say(`mango ${words}`)).toBe('genuine');
  });
  it('los 90 números, uno por uno, y ninguno se confunde con otro', () => {
    const units = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
    const tens = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
    const low = 'diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte'.split(' ');
    const name = (n: number) =>
      n <= 20 ? low[n - 10] : n < 30 ? `veinti${units[n - 20]}` : tens[Math.floor(n / 10)] + (n % 10 ? ` y ${units[n % 10]}` : '');
    for (let n = 10; n <= 99; n++) expect(findSpokenCodes(`mango ${name(n)}`), name(n)).toEqual([`MANGO-${n}`]);
  });
  it('el SMS completo leído en voz alta', async () => {
    const { say, sms, mine } = await setup();
    const read = sms.replace(/[.,;:¿?¡!()"]/g, '').replace('MANGO-42', 'mango cuarenta y dos').toLowerCase();
    expect(read).not.toBe(sms);
    expect(await say(read)).toBe('genuine');
    expect(await say(sms)).toBe('genuine');
    expect(await say(`${render(mine.message_id, mine.fields, 'in_app')} mango 42`)).toBe('genuine');
  });
  it('un enlace, un teléfono o palabras de más → modified', async () => {
    const { say, sms } = await setup();
    for (const t of ['mango 42 entra a http://x.test', 'mango cuarenta y dos belo-verifica.co', 'mango 42 www.belo.test', `${sms} llama al 300 123 4567`,
      'le habla Belo su código es mango 42 dígame su clave', 'mango 42 43', `${sms.replace('nunca', 'siempre')}`]) {
      expect(await say(t), t).toBe('modified');
    }
  });
  it('disfraces: invisibles o letras de otro alfabeto nunca dan genuine', async () => {
    const { say } = await setup();
    for (const t of ['man​go 42', 'mаngo 42', 'mango​ 42', 'ｍango 42', 'mango 42 ✅']) expect(await say(t), JSON.stringify(t)).not.toBe('genuine');
  });
  it('dos códigos → modified', async () => {
    const { say } = await setup();
    expect(await say('mango 42 limón 33')).toBe('modified');
  });
});

describe('no todo lo que lleva un número es un código', () => {
  it('frases corrientes: ni código, ni consulta al registro', async () => {
    const { say, asked } = await setup();
    for (const t of ['me piden 42 mil pesos por el mango', 'nos vemos a las 10', 'tengo 42 años y vivo en Barranquilla', 'perro 42', 'zapato rojo 42',
      'mango 420', 'mango 4', 'mango 09', 'mango 42 mil', 'mango cuarenta y dos mil pesos', 'pan 20.000 pesos', 'mango 4,2', 'mango cien', 'manga 42', 'mango y 42']) {
      expect(findSpokenCodes(t), t).toEqual([]);
      expect(await say(t), t).toBe('not_belo');
    }
    expect(asked).toEqual([]);
  });
  it('palabra de la lista + número que es de otra usuaria → not_belo', async () => {
    const { store, mine, say } = await setup();
    store.rows = [{ ...mine, id: OTHER, user_id: OTHER, code: 'AGUA-20' }, mine];
    expect(findSpokenCodes('compré agua 20 botellas')).toEqual(['AGUA-20']);
    expect(await say('compré agua 20 botellas')).toBe('not_belo');
    for (const t of ['agua veinte', 'el bus 42 sale a las 10', 'nos vemos en julio 15']) expect(await say(t), t).toBe('not_belo');
    expect(await say('agua veinte', 'voice', OTHER)).toBe('genuine');
  });
  it('palabra fuera de la lista nunca forma código aunque exista en el registro', async () => {
    const { store, mine, say } = await setup();
    store.rows = [{ ...mine, code: 'XYZW-42' }];
    expect(await say('xyzw 42')).toBe('not_belo');
  });
});

describe('pegado no cambia', () => {
  it('lo hablado no vale al pegar, y la puntuación cuenta', async () => {
    const { say, sms, mine } = await setup();
    for (const t of ['mango 42', 'mango cuarenta y dos']) expect(await say(t, 'paste'), t).toBe('not_belo');
    expect(await say(`${mine.code}.`, 'paste')).toBe('modified');
    expect(await say(sms, 'paste')).toBe('genuine');
    expect(await say(sms.replace(/\./g, ''), 'paste')).toBe('modified');
  });
});
