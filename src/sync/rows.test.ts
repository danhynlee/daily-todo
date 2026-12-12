import { describe, expect, it } from 'vitest';
import type { AppState } from '../domain/types';
import { fromRows, toRows } from './rows';

const state: AppState = {
  topics: [
    { id: 't1', name: 'LeetCode', color: 'moss', createdAt: Date.UTC(2026, 11, 11, 9, 30, 0, 123) },
    { id: 't2', name: 'Reading', color: 'plum', createdAt: 2, archived: true },
  ],
  days: {
    '2026-12-11': {
      date: '2026-12-11',
      goals: [
        { id: 'g2', topicId: 't2', done: false },
        { id: 'g1', topicId: 't1', done: true, entryId: 'e1' },
      ],
    },
  },
  entries: [{ id: 'e1', topicId: 't1', date: '2026-12-11', message: 'Two Sum', createdAt: 5 }],
};

describe('rows', () => {
  it('round-trips state, keeping timestamps to the millisecond', () => {
    expect(fromRows(toRows(state))).toEqual(state);
    expect(toRows(state).topics[0]!.created_at).toBe('2026-12-11T09:30:00.123Z');
  });

  it('orders goals by position, whatever order the rows come in', () => {
    const rows = toRows(state);
    rows.goals.reverse();
    expect(fromRows(rows).days['2026-12-11']!.goals.map((g) => g.id)).toEqual(['g2', 'g1']);
  });

  it('reads timestamps in the form Postgres returns them', () => {
    const rows = toRows(state);
    rows.topics[0]!.created_at = '2026-12-11T09:30:00.123+00:00';
    expect(fromRows(rows).topics[0]!.createdAt).toBe(state.topics[0]!.createdAt);
  });

  it('drops rows that point at missing topics', () => {
    const rows = toRows(state);
    rows.topics = rows.topics.filter((t) => t.id !== 't2');
    expect(fromRows(rows).days['2026-12-11']!.goals.map((g) => g.id)).toEqual(['g1']);
  });
});
