export interface KeyValue {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
}

/** SecureStore no garantiza más de 2048 bytes por entrada y la sesión los supera. */
const CHUNK = 1800;
const MAX_CHUNKS = 32;

/** Parte el valor (ya en ASCII) en entradas `clave.0…n`; `clave.n` guarda cuántas son y se escribe al final. */
export const chunkedStorage = (kv: KeyValue) => {
  const countOf = async (key: string): Promise<number> => {
    const n = Number(await kv.get(`${key}.n`));
    return Number.isInteger(n) && n > 0 && n <= MAX_CHUNKS ? n : 0;
  };
  return {
    getItem: async (key: string): Promise<string | null> => {
      const n = await countOf(key);
      if (n === 0) return null;
      const parts = await Promise.all(Array.from({ length: n }, (_, i) => kv.get(`${key}.${i}`)));
      if (parts.some((p) => p === null)) return null;
      try {
        return decodeURIComponent(parts.join(''));
      } catch {
        return null;
      }
    },
    setItem: async (key: string, value: string): Promise<void> => {
      const encoded = encodeURIComponent(value);
      const parts = encoded.match(new RegExp(`.{1,${CHUNK}}`, 'g')) ?? [''];
      if (parts.length > MAX_CHUNKS) throw new RangeError('SESSION_TOO_LARGE');
      const before = await countOf(key);
      await kv.remove(`${key}.n`);
      await Promise.all(parts.map((p, i) => kv.set(`${key}.${i}`, p)));
      await kv.set(`${key}.n`, String(parts.length));
      for (let i = parts.length; i < before; i++) await kv.remove(`${key}.${i}`);
    },
    removeItem: async (key: string): Promise<void> => {
      const n = await countOf(key);
      await kv.remove(`${key}.n`);
      for (let i = 0; i < n; i++) await kv.remove(`${key}.${i}`);
    },
  };
};
