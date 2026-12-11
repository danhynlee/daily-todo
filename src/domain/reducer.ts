import {
  TOPIC_COLORS,
  type AppState,
  type DateKey,
  type DayPlan,
  type Entry,
  type Goal,
  type Topic,
  type TopicColor,
} from './types';

/**
 * Every state change in the app. Actions carry their own ids and timestamps,
 * so the reducer stays pure and easy to test.
 */
export type Action =
  | { type: 'addGoal'; date: DateKey; name: string; goalId: string; topicId: string; now: number }
  | { type: 'removeGoal'; date: DateKey; goalId: string }
  | { type: 'moveGoal'; date: DateKey; goalId: string; by: -1 | 1 }
  | {
      type: 'commitGoal';
      date: DateKey;
      goalId: string;
      entryId: string;
      message: string;
      now: number;
    }
  | { type: 'undoGoal'; date: DateKey; goalId: string }
  | { type: 'editEntry'; entryId: string; message: string }
  | { type: 'copyGoals'; from: DateKey; to: DateKey; goalIds: string[] }
  | {
      type: 'logEntry';
      date: DateKey;
      topicId: string;
      goalId: string;
      entryId: string;
      message: string;
      now: number;
    }
  | { type: 'renameTopic'; topicId: string; name: string }
  | { type: 'setTopicColor'; topicId: string; color: TopicColor }
  | { type: 'setTopicArchived'; topicId: string; archived: boolean }
  | { type: 'replaceState'; state: AppState };

export const normalizeName = (name: string) => name.trim().replace(/\s+/g, ' ');

export function findTopicByName(state: AppState, name: string): Topic | undefined {
  const wanted = normalizeName(name).toLocaleLowerCase();
  return state.topics.find((t) => t.name.toLocaleLowerCase() === wanted);
}

/** The palette color used least so far, so new topics stay easy to tell apart. */
export function nextTopicColor(topics: Topic[]): TopicColor {
  const counts = new Map<TopicColor, number>(TOPIC_COLORS.map((c) => [c, 0]));
  for (const t of topics) counts.set(t.color, (counts.get(t.color) ?? 0) + 1);
  return TOPIC_COLORS.reduce((best, c) => (counts.get(c)! < counts.get(best)! ? c : best));
}

const dayOf = (state: AppState, date: DateKey): DayPlan => state.days[date] ?? { date, goals: [] };

function withDay(state: AppState, date: DateKey, goals: Goal[]): AppState {
  const days = { ...state.days };
  if (goals.length === 0) delete days[date];
  else days[date] = { date, goals };
  return { ...state, days };
}

function updateGoal(
  state: AppState,
  date: DateKey,
  goalId: string,
  update: (goal: Goal) => Goal,
): AppState {
  const day = dayOf(state, date);
  if (!day.goals.some((g) => g.id === goalId)) return state;
  return withDay(
    state,
    date,
    day.goals.map((g) => (g.id === goalId ? update(g) : g)),
  );
}

const withoutEntry = (state: AppState, entryId: string | undefined): AppState =>
  entryId ? { ...state, entries: state.entries.filter((e) => e.id !== entryId) } : state;

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'addGoal': {
      const name = normalizeName(action.name);
      if (!name) return state;
      let next = state;
      let topic = findTopicByName(state, name);
      if (!topic) {
        topic = {
          id: action.topicId,
          name,
          color: nextTopicColor(state.topics),
          createdAt: action.now,
        };
        next = { ...state, topics: [...state.topics, topic] };
      } else if (topic.archived) {
        const id = topic.id;
        next = {
          ...state,
          topics: state.topics.map((t) => (t.id === id ? { ...t, archived: false } : t)),
        };
      }
      const day = dayOf(next, action.date);
      if (day.goals.some((g) => g.topicId === topic.id)) return next;
      return withDay(next, action.date, [
        ...day.goals,
        { id: action.goalId, topicId: topic.id, done: false },
      ]);
    }

    case 'removeGoal': {
      const day = dayOf(state, action.date);
      const goal = day.goals.find((g) => g.id === action.goalId);
      if (!goal) return state;
      return withDay(
        withoutEntry(state, goal.entryId),
        action.date,
        day.goals.filter((g) => g.id !== action.goalId),
      );
    }

    case 'moveGoal': {
      const goals = [...dayOf(state, action.date).goals];
      const from = goals.findIndex((g) => g.id === action.goalId);
      const to = from + action.by;
      if (from < 0 || to < 0 || to >= goals.length) return state;
      [goals[from], goals[to]] = [goals[to]!, goals[from]!];
      return withDay(state, action.date, goals);
    }

    case 'commitGoal': {
      const message = action.message.trim();
      const goal = dayOf(state, action.date).goals.find((g) => g.id === action.goalId);
      if (!message || !goal || goal.done) return state;
      const entry: Entry = {
        id: action.entryId,
        topicId: goal.topicId,
        date: action.date,
        message,
        createdAt: action.now,
      };
      return updateGoal(
        { ...state, entries: [...state.entries, entry] },
        action.date,
        goal.id,
        (g) => ({
          ...g,
          done: true,
          entryId: entry.id,
        }),
      );
    }

    case 'undoGoal': {
      const goal = dayOf(state, action.date).goals.find((g) => g.id === action.goalId);
      if (!goal || !goal.done) return state;
      return updateGoal(withoutEntry(state, goal.entryId), action.date, goal.id, (g) => ({
        id: g.id,
        topicId: g.topicId,
        done: false,
      }));
    }

    case 'editEntry': {
      const message = action.message.trim();
      if (!message) return state;
      return {
        ...state,
        entries: state.entries.map((e) => (e.id === action.entryId ? { ...e, message } : e)),
      };
    }

    case 'copyGoals': {
      const source = dayOf(state, action.from).goals;
      const target = dayOf(state, action.to).goals;
      const planned = new Set(target.map((g) => g.topicId));
      const active = new Set(state.topics.filter((t) => !t.archived).map((t) => t.id));
      const added: Goal[] = [];
      source.forEach((g, i) => {
        const id = action.goalIds[i];
        if (!id || planned.has(g.topicId) || !active.has(g.topicId)) return;
        planned.add(g.topicId);
        added.push({ id, topicId: g.topicId, done: false });
      });
      return added.length ? withDay(state, action.to, [...target, ...added]) : state;
    }

    case 'logEntry': {
      const message = action.message.trim();
      if (!message || !state.topics.some((t) => t.id === action.topicId)) return state;
      const existing = dayOf(state, action.date).goals.find((g) => g.topicId === action.topicId);
      if (existing?.done) return state;
      const withGoal = existing
        ? state
        : withDay(state, action.date, [
            ...dayOf(state, action.date).goals,
            { id: action.goalId, topicId: action.topicId, done: false },
          ]);
      return reducer(withGoal, {
        type: 'commitGoal',
        date: action.date,
        goalId: existing?.id ?? action.goalId,
        entryId: action.entryId,
        message,
        now: action.now,
      });
    }

    case 'renameTopic': {
      const name = normalizeName(action.name);
      const clash = findTopicByName(state, name);
      if (!name || (clash && clash.id !== action.topicId)) return state;
      return {
        ...state,
        topics: state.topics.map((t) => (t.id === action.topicId ? { ...t, name } : t)),
      };
    }

    case 'setTopicColor':
      return {
        ...state,
        topics: state.topics.map((t) =>
          t.id === action.topicId ? { ...t, color: action.color } : t,
        ),
      };

    case 'setTopicArchived':
      return {
        ...state,
        topics: state.topics.map((t) =>
          t.id === action.topicId ? { ...t, archived: action.archived } : t,
        ),
      };

    case 'replaceState':
      return action.state;
  }
}
