import { describe, expect, it } from 'vitest';
import {
  bodyOf,
  commitsInMonth,
  currentStreak,
  entriesForTopic,
  previousPlannedDay,
  subjectOf,
} from './selectors';
import type { AppState, Entry } from './types';

const entry = (id: string, date: string, createdAt = 0, topicId = 't1'): Entry => ({
  id,
  topicId,
  date,
  message: id,
  createdAt,
});

const state = (entries: Entry[]): AppState => ({ topics: [], days: {}, entries });

describe('currentStreak', () => {
  const s = state([
    entry('a', '2026-12-08'),
    entry('b', '2026-12-09'),
    entry('c', '2026-12-10'),
    entry('d', '2026-12-10'),
  ]);

  it('counts back from yesterday while today has no commits yet', () => {
    expect(currentStreak(s, '2026-12-11')).toBe(3);
  });

  it('includes today once it has a commit', () => {
    expect(currentStreak(state([...s.entries, entry('e', '2026-12-11')]), '2026-12-11')).toBe(4);
  });

  it('is zero after a missed day', () => {
    expect(currentStreak(s, '2026-12-12')).toBe(0);
  });

  it('crosses month boundaries', () => {
    expect(
      currentStreak(state([entry('a', '2026-11-30'), entry('b', '2026-12-01')]), '2026-12-01'),
    ).toBe(2);
  });
});

describe('entriesForTopic', () => {
  it('returns the topic entries newest first', () => {
    const s = state([
      entry('old', '2026-12-01'),
      entry('new-late', '2026-12-05', 2),
      entry('other', '2026-12-06', 0, 't2'),
      entry('new-early', '2026-12-05', 1),
    ]);
    expect(entriesForTopic(s, 't1').map((e) => e.id)).toEqual(['new-late', 'new-early', 'old']);
  });
});

describe('commitsInMonth', () => {
  it('counts entries in the given month only', () => {
    const s = state([entry('a', '2026-11-30'), entry('b', '2026-12-01'), entry('c', '2026-12-31')]);
    expect(commitsInMonth(s, { year: 2026, month: 11 })).toBe(2);
  });
});

describe('previousPlannedDay', () => {
  it('finds the latest earlier day with goals', () => {
    const s: AppState = {
      topics: [],
      entries: [],
      days: {
        '2026-12-05': { date: '2026-12-05', goals: [{ id: 'g', topicId: 't', done: false }] },
        '2026-12-08': { date: '2026-12-08', goals: [{ id: 'h', topicId: 't', done: true }] },
        '2026-12-11': { date: '2026-12-11', goals: [{ id: 'i', topicId: 't', done: false }] },
      },
    };
    expect(previousPlannedDay(s, '2026-12-11')).toBe('2026-12-08');
    expect(previousPlannedDay(s, '2026-12-05')).toBeUndefined();
  });
});

describe('commit message parts', () => {
  it('splits the subject from the body', () => {
    expect(subjectOf('Two Sum\n\nUsed a hash map')).toBe('Two Sum');
    expect(bodyOf('Two Sum\n\nUsed a hash map')).toBe('Used a hash map');
    expect(bodyOf('One line')).toBe('');
  });
});
