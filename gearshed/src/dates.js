import { badRequest } from './errors.js';

const DAY = 86_400_000;

export function parseDay(value, name) {
  const ok = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const ms = ok ? Date.parse(`${value}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || toDay(ms) !== value) throw badRequest(`${name} must be a day`);
  return ms;
}

export const toDay = (ms) => new Date(ms).toISOString().slice(0, 10);
export const addMinutes = (iso, n) => new Date(Date.parse(iso) + n * 60_000).toISOString();
export const addDays = (day, n) => toDay(Date.parse(`${day}T00:00:00Z`) + n * DAY);
export const daysBetween = (start, end) =>
  (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY;

export const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();

// Ranges include the start day and stop before the end day.
export const overlaps = (a, b) => a.start < b.end && b.start < a.end;
