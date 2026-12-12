import type { AppState, DayPlan, TopicColor } from '../domain/types';
import { validateState } from '../domain/validate';

/**
 * The database's shape for app state: one row per topic, entry and goal, as
 * `load_state()` returns them and `apply_changes()` accepts them
 * (see supabase/migrations). Timestamps are ISO strings.
 */
export interface TopicRow {
  id: string;
  name: string;
  color: TopicColor;
  archived: boolean;
  created_at: string;
}

export interface EntryRow {
  id: string;
  topic_id: string;
  date: string;
  message: string;
  created_at: string;
}

export interface GoalRow {
  id: string;
  date: string;
  topic_id: string;
  /** Index in the day's priority order. */
  position: number;
  done: boolean;
  entry_id: string | null;
}

export interface Rows {
  topics: TopicRow[];
  entries: EntryRow[];
  goals: GoalRow[];
}

export const TABLES = ['topics', 'entries', 'goals'] as const;
export type Table = (typeof TABLES)[number];
export type RowOf<T extends Table> = Rows[T][number];

const iso = (ms: number) => new Date(ms).toISOString();

export function topicRows(state: AppState): TopicRow[] {
  return state.topics.map((t) => ({
    id: t.id,
    name: t.name,
    color: t.color,
    archived: t.archived ?? false,
    created_at: iso(t.createdAt),
  }));
}

export function entryRows(state: AppState): EntryRow[] {
  return state.entries.map((e) => ({
    id: e.id,
    topic_id: e.topicId,
    date: e.date,
    message: e.message,
    created_at: iso(e.createdAt),
  }));
}

export function goalRows(state: AppState): GoalRow[] {
  return Object.values(state.days).flatMap((day) =>
    day.goals.map((g, position) => ({
      id: g.id,
      date: day.date,
      topic_id: g.topicId,
      position,
      done: g.done,
      entry_id: g.entryId ?? null,
    })),
  );
}

export const toRows = (state: AppState): Rows => ({
  topics: topicRows(state),
  entries: entryRows(state),
  goals: goalRows(state),
});

/** Rebuilds app state from rows, checking them the same way as any other stored data. */
export function fromRows(rows: Rows): AppState {
  const byDate = new Map<string, GoalRow[]>();
  for (const g of rows.goals) byDate.set(g.date, [...(byDate.get(g.date) ?? []), g]);

  const days: Record<string, DayPlan> = {};
  for (const [date, goals] of byDate) {
    days[date] = {
      date,
      goals: goals
        .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
        .map((g) => ({
          id: g.id,
          topicId: g.topic_id,
          done: g.done,
          ...(g.entry_id ? { entryId: g.entry_id } : {}),
        })),
    };
  }

  return validateState({
    topics: rows.topics.map((t) => ({
      id: t.id,
      name: t.name,
      color: t.color,
      createdAt: Date.parse(t.created_at),
      ...(t.archived ? { archived: true } : {}),
    })),
    entries: rows.entries.map((e) => ({
      id: e.id,
      topicId: e.topic_id,
      date: e.date,
      message: e.message,
      createdAt: Date.parse(e.created_at),
    })),
    days,
  });
}
