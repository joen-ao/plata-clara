import { bogotaParts } from '@plata-clara/core';

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** Fecha calendario en Bogotá ("2026-12-01"). */
export const bogotaDate = (ms: number): string => {
  const { year, month, day } = bogotaParts(new Date(ms).toISOString());
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
};
