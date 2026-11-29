import { IsoDateTime, PeriodMonth } from './schemas/common';

/** Colombia no tiene horario de verano: America/Bogota es UTC-5 fijo. Sin Intl (Hermes). */
const BOGOTA_OFFSET_MS = -5 * 60 * 60 * 1000;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export const bogotaParts = (isoDateTime: string): LocalParts => {
  const d = new Date(Date.parse(IsoDateTime.parse(isoDateTime)) + BOGOTA_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
};

/** Mes calendario en Bogotá ("2026-12") de un instante. */
export const bogotaMonth = (isoDateTime: string): string => {
  const { year, month } = bogotaParts(isoDateTime);
  return `${pad(year, 4)}-${pad(month)}`;
};

/** Desplaza un periodo: shiftMonth('2026-01', -1) = '2025-12'. */
export const shiftMonth = (period: string, delta: number): string => {
  const [y, m] = PeriodMonth.parse(period).split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + delta;
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}`;
};
