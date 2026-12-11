import { describe, expect, it } from 'vitest';
import { nextTopicColor, reducer, type Action } from './reducer';
import { emptyState, type AppState } from './types';

const D = '2026-12-11';
let seq = 0;
const id = () => `id${++seq}`;

const run = (state: AppState, ...actions: Action[]) => actions.reduce(reducer, state);
const add = (name: string, date = D): Action => ({
  type: 'addGoal',
  date,
  name,
  goalId: id(),
  topicId: id(),
  now: 1,
});
const goals = (s: AppState, date = D) => s.days[date]?.goals ?? [];
const names = (s: AppState, date = D) =>
  goals(s, date).map((g) => s.topics.find((t) => t.id === g.topicId)!.name);

describe('addGoal', () => {
  it('creates a topic and plans it for the day', () => {
    const s = run(emptyState(), add('  LeetCode  '));
    expect(s.topics).toHaveLength(1);
    expect(s.topics[0]!.name).toBe('LeetCode');
    expect(names(s)).toEqual(['LeetCode']);
  });

  it('reuses an existing topic regardless of case', () => {
    const s = run(emptyState(), add('LeetCode', '2026-12-10'), add('leetcode'));
    expect(s.topics).toHaveLength(1);
    expect(goals(s)[0]!.topicId).toBe(s.topics[0]!.id);
  });

  it('ignores blank names and duplicates within a day', () => {
    const s = run(emptyState(), add('   '), add('Learning'), add('LEARNING'));
    expect(names(s)).toEqual(['Learning']);
  });

  it('gives new topics different colors', () => {
    const s = run(emptyState(), add('A'), add('B'), add('C'));
    expect(new Set(s.topics.map((t) => t.color)).size).toBe(3);
    expect(nextTopicColor([])).toBe('slate');
  });

  it('restores an archived topic when it is planned again', () => {
    let s = run(emptyState(), add('Rust'));
    s = run(
      s,
      { type: 'setTopicArchived', topicId: s.topics[0]!.id, archived: true },
      add('rust', '2026-12-12'),
    );
    expect(s.topics[0]!.archived).toBe(false);
  });
});

describe('moveGoal', () => {
  it('swaps a goal with its neighbour and ignores moves past the ends', () => {
    let s = run(emptyState(), add('A'), add('B'), add('C'));
    const [a, , c] = goals(s);
    s = run(s, { type: 'moveGoal', date: D, goalId: c!.id, by: -1 });
    expect(names(s)).toEqual(['A', 'C', 'B']);
    const same = run(s, { type: 'moveGoal', date: D, goalId: a!.id, by: -1 });
    expect(same).toBe(s);
  });
});

describe('commit, edit and undo', () => {
  const setup = () => {
    const s = run(emptyState(), add('LeetCode'));
    return { s, goalId: goals(s)[0]!.id };
  };

  it('commits a goal with a log entry', () => {
    const { s, goalId } = setup();
    const next = run(s, {
      type: 'commitGoal',
      date: D,
      goalId,
      entryId: 'e1',
      message: '  Two Sum\n\nhash map  ',
      now: 5,
    });
    expect(goals(next)[0]).toMatchObject({ done: true, entryId: 'e1' });
    expect(next.entries).toEqual([
      { id: 'e1', topicId: s.topics[0]!.id, date: D, message: 'Two Sum\n\nhash map', createdAt: 5 },
    ]);
  });

  it('refuses an empty message', () => {
    const { s, goalId } = setup();
    const next = run(s, {
      type: 'commitGoal',
      date: D,
      goalId,
      entryId: 'e1',
      message: ' ',
      now: 1,
    });
    expect(next).toBe(s);
  });

  it('edits and undoes a commit', () => {
    const { s, goalId } = setup();
    let next = run(s, { type: 'commitGoal', date: D, goalId, entryId: 'e1', message: 'a', now: 1 });
    next = run(next, { type: 'editEntry', entryId: 'e1', message: 'b' });
    expect(next.entries[0]!.message).toBe('b');
    next = run(next, { type: 'undoGoal', date: D, goalId });
    expect(next.entries).toEqual([]);
    expect(goals(next)[0]).toEqual({ id: goalId, topicId: s.topics[0]!.id, done: false });
  });

  it('removing a committed goal removes its entry, and empty days are dropped', () => {
    const { s, goalId } = setup();
    let next = run(s, { type: 'commitGoal', date: D, goalId, entryId: 'e1', message: 'a', now: 1 });
    next = run(next, { type: 'removeGoal', date: D, goalId });
    expect(next.entries).toEqual([]);
    expect(next.days[D]).toBeUndefined();
  });
});

describe('copyGoals', () => {
  it('copies topics from an earlier day, skipping planned and archived ones', () => {
    let s = run(
      emptyState(),
      add('A', '2026-12-09'),
      add('B', '2026-12-09'),
      add('C', '2026-12-09'),
    );
    const b = s.topics.find((t) => t.name === 'B')!;
    s = run(s, add('A'), { type: 'setTopicArchived', topicId: b.id, archived: true });
    s = run(s, { type: 'copyGoals', from: '2026-12-09', to: D, goalIds: ['n1', 'n2', 'n3'] });
    expect(names(s)).toEqual(['A', 'C']);
    expect(goals(s).every((g) => !g.done)).toBe(true);
  });
});

describe('logEntry', () => {
  it('adds a done goal and entry for a past day', () => {
    let s = run(emptyState(), add('Learning'));
    const topicId = s.topics[0]!.id;
    s = run(s, {
      type: 'logEntry',
      date: '2026-12-01',
      topicId,
      goalId: 'g9',
      entryId: 'e9',
      message: 'Read about Raft',
      now: 1,
    });
    expect(goals(s, '2026-12-01')).toEqual([{ id: 'g9', topicId, done: true, entryId: 'e9' }]);
    expect(s.entries.map((e) => e.date)).toEqual(['2026-12-01']);
  });

  it('completes an existing open goal instead of adding another', () => {
    let s = run(emptyState(), add('Learning'));
    const goal = goals(s)[0]!;
    s = run(s, {
      type: 'logEntry',
      date: D,
      topicId: goal.topicId,
      goalId: 'unused',
      entryId: 'e1',
      message: 'x',
      now: 1,
    });
    expect(goals(s)).toEqual([{ ...goal, done: true, entryId: 'e1' }]);
  });
});

describe('topics', () => {
  it('renames, but not to an empty or existing name', () => {
    let s = run(emptyState(), add('A'), add('B'));
    const [a] = s.topics;
    s = run(s, { type: 'renameTopic', topicId: a!.id, name: 'b' });
    expect(s.topics[0]!.name).toBe('A');
    s = run(s, { type: 'renameTopic', topicId: a!.id, name: '  Algorithms ' });
    expect(s.topics[0]!.name).toBe('Algorithms');
  });
});
