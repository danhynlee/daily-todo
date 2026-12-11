import { describe, expect, it } from 'vitest';
import { addDays, addMonths, fromDateKey, isDateKey, monthGrid, toDateKey } from './date';

describe('toDateKey', () => {
  it('uses the local date, not UTC', () => {
    // 11:30 pm local time is still the same day, whatever the UTC date is.
    expect(toDateKey(new Date(2026, 11, 11, 23, 30))).toBe('2026-12-11');
    expect(toDateKey(new Date(2026, 11, 12, 0, 5))).toBe('2026-12-12');
  });

  it('round-trips through fromDateKey', () => {
    expect(toDateKey(fromDateKey('2024-02-29'))).toBe('2024-02-29');
  });
});

describe('isDateKey', () => {
  it('accepts real dates only', () => {
    expect(isDateKey('2026-12-11')).toBe(true);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('2026-1-1')).toBe(false);
    expect(isDateKey(20261211)).toBe(false);
  });
});

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('steps over daylight saving changes one calendar day at a time', () => {
    // US and EU DST transitions in 2026.
    for (const start of ['2026-03-07', '2026-03-28', '2026-10-24', '2026-10-31']) {
      const keys = Array.from({ length: 4 }, (_, i) => addDays(start, i));
      expect(new Set(keys).size).toBe(4);
      expect(addDays(keys[3]!, -3)).toBe(start);
    }
  });
});

describe('monthGrid', () => {
  it('pads to whole Sunday-first weeks', () => {
    // December 2026 starts on a Tuesday and has 31 days.
    const weeks = monthGrid({ year: 2026, month: 11 });
    expect(weeks).toHaveLength(5);
    expect(weeks[0]!.slice(0, 3)).toEqual([null, null, '2026-12-01']);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('handles a February that fits in four weeks', () => {
    expect(monthGrid({ year: 2026, month: 1 })).toHaveLength(4);
  });
});

describe('addMonths', () => {
  it('wraps years', () => {
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });
});
