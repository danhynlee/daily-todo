import { describe, expect, it } from 'vitest';
import { reducer, type Action } from '../domain/reducer';
import { emptyState, type AppState } from '../domain/types';
import {
  addToPending,
  applyChanges,
  diffState,
  emptyPending,
  isEmpty,
  noChanges,
  pendingToChanges,
  restorePending,
} from './changes';
import { fromRows, toRows, type TopicRow } from './rows';

const D1 = '2026-12-11';
const D2 = '2026-12-12';

/** A day of use, touching every kind of action. */
const script: Action[] = [
  { type: 'addGoal', date: D1, name: 'LeetCode', goalId: 'g1', topicId: 't1', now: 1_000 },
  { type: 'addGoal', date: D1, name: 'System design', goalId: 'g2', topicId: 't2', now: 2_000 },
  { type: 'addGoal', date: D1, name: 'Reading', goalId: 'g3', topicId: 't3', now: 3_000 },
  { type: 'moveGoal', date: D1, goalId: 'g3', by: -1 },
  { type: 'commitGoal', date: D1, goalId: 'g1', entryId: 'e1', message: 'Two Sum', now: 4_000 },
  { type: 'editEntry', entryId: 'e1', message: 'Two Sum\nHash maps' },
  { type: 'commitGoal', date: D1, goalId: 'g2', entryId: 'e2', message: 'Caching', now: 5_000 },
  { type: 'undoGoal', date: D1, goalId: 'g2' },
  { type: 'copyGoals', from: D1, to: D2, goalIds: ['g4', 'g5', 'g6'] },
  { type: 'removeGoal', date: D1, goalId: 'g1' },
  {
    type: 'logEntry',
    date: D2,
    topicId: 't2',
    goalId: 'g7',
    entryId: 'e3',
    message: 'Queues',
    now: 6_000,
  },
  { type: 'renameTopic', topicId: 't3', name: 'Books' },
  { type: 'setTopicColor', topicId: 't3', color: 'rose' },
  { type: 'setTopicArchived', topicId: 't3', archived: true },
  { type: 'removeGoal', date: D2, goalId: 'g4' },
  { type: 'removeGoal', date: D2, goalId: 'g5' },
];

/** Ignores array order where the app doesn't depend on it. */
const normal = (s: AppState) => ({
  ...s,
  topics: [...s.topics].sort((a, b) => a.id.localeCompare(b.id)),
  entries: [...s.entries].sort((a, b) => a.id.localeCompare(b.id)),
});

describe('diffState', () => {
  it('turns every action into writes that rebuild the same state', () => {
    let state = emptyState();
    let rows = toRows(state);
    for (const action of script) {
      const next = reducer(state, action);
      rows = applyChanges(rows, diffState(state, next));
      expect(normal(fromRows(rows)), action.type).toEqual(normal(next));
      state = next;
    }
    // Removing a committed goal removes its entry too.
    expect(state.entries.map((e) => e.id)).toEqual(['e3']);
  });

  it('writes only the rows an action touches', () => {
    const s1 = script.slice(0, 3).reduce(reducer, emptyState());

    const moved = diffState(s1, reducer(s1, { type: 'moveGoal', date: D1, goalId: 'g3', by: -1 }));
    expect(moved.upsert.goals.map((g) => [g.id, g.position])).toEqual([
      ['g3', 1],
      ['g2', 2],
    ]);
    expect(moved.upsert.topics).toEqual([]);
    expect(moved.upsert.entries).toEqual([]);

    const committed = reducer(s1, {
      type: 'commitGoal',
      date: D1,
      goalId: 'g1',
      entryId: 'e1',
      message: 'Two Sum',
      now: 9,
    });
    const commit = diffState(s1, committed);
    expect(commit.upsert.entries.map((e) => e.id)).toEqual(['e1']);
    expect(commit.upsert.goals).toEqual([
      { id: 'g1', date: D1, topic_id: 't1', position: 0, done: true, entry_id: 'e1' },
    ]);

    const undone = diffState(
      committed,
      reducer(committed, { type: 'undoGoal', date: D1, goalId: 'g1' }),
    );
    expect(undone.delete.entries).toEqual(['e1']);
    expect(undone.upsert.goals.map((g) => [g.id, g.done, g.entry_id])).toEqual([
      ['g1', false, null],
    ]);
  });

  it('writes nothing when nothing changed', () => {
    const s = script.reduce(reducer, emptyState());
    expect(isEmpty(diffState(s, s))).toBe(true);
    expect(
      isEmpty(diffState(s, reducer(s, { type: 'renameTopic', topicId: 't1', name: '' }))),
    ).toBe(true);
  });

  it('replaces everything for an import', () => {
    const before = script.slice(0, 5).reduce(reducer, emptyState());
    const imported = reducer(emptyState(), {
      type: 'addGoal',
      date: D2,
      name: 'Other',
      goalId: 'x1',
      topicId: 'y1',
      now: 1,
    });
    const changes = diffState(before, imported);
    expect(changes.delete.topics.sort()).toEqual(['t1', 't2', 't3']);
    expect(changes.delete.entries).toEqual(['e1']);
    expect(normal(fromRows(applyChanges(toRows(before), changes)))).toEqual(normal(imported));
  });
});

describe('pending writes', () => {
  const topic = (id: string, name: string): TopicRow => ({
    id,
    name,
    color: 'slate',
    archived: false,
    created_at: '2026-12-12T00:00:00.000Z',
  });
  const withTopics = (upsert: TopicRow[], remove: string[] = []) => {
    const c = noChanges();
    c.upsert.topics = upsert;
    c.delete.topics = remove;
    return c;
  };

  it('keeps only the last write to each row', () => {
    const p = emptyPending();
    addToPending(p, withTopics([topic('a', 'One'), topic('b', 'Two')]));
    addToPending(p, withTopics([topic('a', 'Uno')], ['b']));
    const out = pendingToChanges(p);
    expect(out.upsert.topics).toEqual([topic('a', 'Uno')]);
    expect(out.delete.topics).toEqual(['b']);
  });

  it('puts a failed batch back under newer writes', () => {
    const failed = emptyPending();
    addToPending(failed, withTopics([topic('a', 'Old'), topic('b', 'Kept')]));
    const now = emptyPending();
    addToPending(now, withTopics([topic('a', 'New')]));
    restorePending(now, failed);
    expect(pendingToChanges(now).upsert.topics).toEqual([topic('a', 'New'), topic('b', 'Kept')]);
  });
});
