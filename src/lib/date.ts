import type { DateKey } from '../domain/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar date of `d` (not UTC). */
export function toDateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== 'string') return false;
  const m = DATE_KEY.exec(value);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toDateKey(d) === value;
}

/** Local midnight on the given date. */
export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = fromDateKey(key);
  // Building from parts (not adding milliseconds) keeps this correct across DST changes.
  return toDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

export function todayKey(now: Date = new Date()): DateKey {
  return toDateKey(now);
}

export interface Month {
  year: number;
  /** 0-based, like `Date#getMonth`. */
  month: number;
}

export function monthOf(key: DateKey): Month {
  const d = fromDateKey(key);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function addMonths({ year, month }: Month, n: number): Month {
  const d = new Date(year, month + n, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function isSameMonth(key: DateKey, { year, month }: Month): boolean {
  const m = monthOf(key);
  return m.year === year && m.month === month;
}

/**
 * The weeks of a month as rows of 7 cells, Sunday first.
 * Cells outside the month are `null`, so the grid has only as many rows as it needs.
 */
export function monthGrid({ year, month }: Month): (DateKey | null)[][] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (DateKey | null)[] = Array.from({ length: first.getDay() }, () => null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(toDateKey(new Date(year, month, day)));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (DateKey | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, options);
const weekdayFmt = fmt({ weekday: 'long' });
const monthDayFmt = fmt({ month: 'long', day: 'numeric' });
const shortFmt = fmt({ weekday: 'short', month: 'short', day: 'numeric' });
const fullFmt = fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const monthFmt = fmt({ month: 'long', year: 'numeric' });
const timeFmt = fmt({ hour: 'numeric', minute: '2-digit', second: '2-digit' });

/** "Thursday" */
export const formatWeekday = (key: DateKey) => weekdayFmt.format(fromDateKey(key));
/** "December 11" */
export const formatMonthDay = (key: DateKey) => monthDayFmt.format(fromDateKey(key));
/** "Thu, Dec 11" */
export const formatShort = (key: DateKey) => shortFmt.format(fromDateKey(key));
/** "Thursday, December 11, 2026" */
export const formatFull = (key: DateKey) => fullFmt.format(fromDateKey(key));
/** "December 2026" */
export const formatMonth = ({ year, month }: Month) => monthFmt.format(new Date(year, month, 1));
/** "3:42:07 PM", or "15:42:07" where the locale uses a 24-hour clock */
export const formatTime = (d: Date) => timeFmt.format(d);

/** "today", "yesterday", or a weekday for the past week, else a short date. */
export function formatRelative(key: DateKey, today: DateKey): string {
  if (key === today) return 'today';
  if (key === addDays(today, -1)) return 'yesterday';
  if (key > addDays(today, -7) && key < today) return formatWeekday(key);
  return formatShort(key);
}
