// Repeating tasks: presets (daily, weekdays, weekly, monthly) and custom rules like
// "every 2 weeks on Mon & Thu" or "every 3 days". Shared by the app, the assistant and the planner.

import { addDays, daysBetween, startOfWeek, weekdayOf } from './dates.js';
import type { ISODate, Recurrence } from './types.js';

export type RepeatUnit = 'day' | 'week' | 'month';

/** How the Stewardship app stores it: a preset name, or a custom rule. */
export type RepeatValue = 'daily' | 'weekdays' | 'weekly' | 'monthly' | { every: number; unit: RepeatUnit; weekdays?: number[] };

export const PRESET_LABELS: Record<string, string> = { daily: 'Daily', weekdays: 'Weekdays', weekly: 'Weekly', monthly: 'Monthly' };
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function toRecurrence(v: RepeatValue | string | null | undefined): Recurrence | null {
  if (!v) return null;
  if (typeof v === 'string') return v in PRESET_LABELS ? { freq: v as Recurrence['freq'] } : null;
  const every = Math.max(1, Math.min(99, Math.round(Number(v.every) || 1)));
  const unit: RepeatUnit = v.unit === 'day' || v.unit === 'month' ? v.unit : 'week';
  const weekdays = unit === 'week' && Array.isArray(v.weekdays) ? [...new Set(v.weekdays.map(Number).filter((d) => d >= 0 && d <= 6))].sort() : [];
  return { freq: 'custom', every, unit, ...(weekdays.length ? { weekdays } : {}) };
}

export function fromRecurrence(r: Recurrence | null | undefined): RepeatValue | null {
  if (!r) return null;
  if (r.freq !== 'custom') return r.freq;
  return { every: r.every ?? 1, unit: r.unit ?? 'week', ...(r.weekdays?.length ? { weekdays: r.weekdays } : {}) };
}

function addMonthsKeepDay(date: ISODate, n: number): ISODate {
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

/** The next date after `from` that the rule lands on. */
export function nextRecurrence(from: ISODate, r: Recurrence): ISODate {
  switch (r.freq) {
    case 'daily':
      return addDays(from, 1);
    case 'weekdays': {
      let d = addDays(from, 1);
      while ([0, 6].includes(weekdayOf(d))) d = addDays(d, 1);
      return d;
    }
    case 'weekly':
      return addDays(from, 7);
    case 'monthly':
      return addMonthsKeepDay(from, 1);
    case 'custom': {
      const every = Math.max(1, r.every ?? 1);
      if (r.unit === 'day') return addDays(from, every);
      if (r.unit === 'month') return addMonthsKeepDay(from, every);
      const days = r.weekdays?.length ? r.weekdays : null;
      if (!days) return addDays(from, 7 * every);
      // Specific weekdays, every N weeks counted from the week of `from`.
      const anchorWeek = startOfWeek(from);
      for (let i = 1; i <= 7 * every + 7; i++) {
        const d = addDays(from, i);
        const weeksApart = Math.round(daysBetween(anchorWeek, startOfWeek(d)) / 7);
        if (weeksApart % every === 0 && days.includes(weekdayOf(d))) return d;
      }
      return addDays(from, 7 * every);
    }
  }
}

/** The first day a new repeating task lands on: today if the rule allows it, else the next match. */
export function firstRecurrence(today: ISODate, r: Recurrence): ISODate {
  const days = r.freq === 'weekdays' ? [1, 2, 3, 4, 5] : r.freq === 'custom' && r.unit === 'week' && r.weekdays?.length ? r.weekdays : null;
  if (!days || days.includes(weekdayOf(today))) return today;
  return nextRecurrence(addDays(today, -1), r.freq === 'custom' ? { ...r, every: 1 } : r);
}

/** "Weekly", "Every 2 weeks on Mon, Thu", "Every 3 days". */
export function describeRecurrence(r: Recurrence | null | undefined): string {
  if (!r) return '';
  if (r.freq !== 'custom') return PRESET_LABELS[r.freq];
  const n = r.every ?? 1;
  const unit = r.unit ?? 'week';
  const base = n === 1 ? `Every ${unit}` : `Every ${n} ${unit}s`;
  return r.weekdays?.length && unit === 'week' ? `${base} on ${r.weekdays.map((d) => DAY_SHORT[d]).join(', ')}` : base;
}
