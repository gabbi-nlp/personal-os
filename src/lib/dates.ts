// Time-zone-aware date helpers. "Today" is always computed in the owner's zone,
// because the server (cron, WhatsApp) runs in UTC.

import type { HHMM, ISODate } from './types.js';

const partsCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = partsCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    partsCache.set(timeZone, f);
  }
  return f;
}

export interface ZonedNow {
  date: ISODate;
  /** Minutes since local midnight. */
  minutes: number;
  /** 0 = Sunday. */
  weekday: number;
}

export function zonedNow(timeZone: string, now: Date = new Date()): ZonedNow {
  const parts = Object.fromEntries(formatter(timeZone).formatToParts(now).map((p) => [p.type, p.value]));
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { date, minutes: Number(parts.hour) * 60 + Number(parts.minute), weekday: weekdayOf(date) };
}

export function todayIn(timeZone: string, now: Date = new Date()): ISODate {
  return zonedNow(timeZone, now).date;
}

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
  } catch {
    return 'America/Los_Angeles';
  }
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Parse `YYYY-MM-DD` as a UTC-midnight Date (calendar arithmetic only). */
function toUTC(date: ISODate): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function isISODate(s: unknown): s is ISODate {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toUTC(s).getTime());
}

export function isHHMM(s: unknown): s is HHMM {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

export function addDays(date: ISODate, n: number): ISODate {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUTC(d);
}

export function weekdayOf(date: ISODate): number {
  return toUTC(date).getUTCDay();
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

export function startOfWeek(date: ISODate): ISODate {
  return addDays(date, -weekdayOf(date));
}

export function startOfMonth(date: ISODate): ISODate {
  return date.slice(0, 8) + '01';
}

export function addMonths(date: ISODate, n: number): ISODate {
  const d = toUTC(startOfMonth(date));
  d.setUTCMonth(d.getUTCMonth() + n);
  return fromUTC(d);
}

export function daysInMonth(date: ISODate): number {
  const d = toUTC(startOfMonth(date));
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.getUTCDate();
}

export function quarterOf(date: ISODate): string {
  const m = Number(date.slice(5, 7));
  return `${date.slice(0, 4)}-Q${Math.ceil(m / 3)}`;
}

export function quarterStart(date: ISODate): ISODate {
  const m = Number(date.slice(5, 7));
  const qm = (Math.ceil(m / 3) - 1) * 3 + 1;
  return `${date.slice(0, 4)}-${String(qm).padStart(2, '0')}-01`;
}

export function toMinutes(t: HHMM): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(min: number): HHMM {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(min)));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function weekdayName(date: ISODate, short = false): string {
  const n = WEEKDAYS[weekdayOf(date)];
  return short ? n.slice(0, 3) : n;
}

export function monthName(date: ISODate, short = false): string {
  const n = MONTHS[Number(date.slice(5, 7)) - 1];
  return short ? n.slice(0, 3) : n;
}

/** "Wed, Oct 7" */
export function formatShort(date: ISODate): string {
  return `${weekdayName(date, true)}, ${monthName(date, true)} ${Number(date.slice(8, 10))}`;
}

/** "Today", "Tomorrow", "Wed, Oct 7" */
export function formatRelative(date: ISODate, today: ISODate): string {
  const diff = daysBetween(today, date);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatShort(date);
}

/** "3:00 PM" */
export function formatTime(t: HHMM): string {
  const [h, m] = t.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatHourLabel(h: number): string {
  if (h === 0) return '12 AM';
  if (h === 12) return '12 PM';
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

/**
 * Convert a wall-clock date + time in `timeZone` to a UTC instant.
 * Used when writing events to Google and for scheduling.
 */
export function zonedToUTC(date: ISODate, time: HHMM, timeZone: string): Date {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  // Offset of the zone at the guessed instant, then correct once (handles DST edges well enough for calendar use).
  const offset = (instant: number) => {
    const z = zonedNow(timeZone, new Date(instant));
    const asUTC = Date.UTC(Number(z.date.slice(0, 4)), Number(z.date.slice(5, 7)) - 1, Number(z.date.slice(8, 10)), Math.floor(z.minutes / 60), z.minutes % 60);
    return asUTC - Math.floor(instant / 60_000) * 60_000;
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first));
}
