import { addDays, isSameMonth, type Month } from '../lib/date';
import type { AppState, DateKey, Entry, Topic } from './types';

/** Newest first: by date, then by when it was written. */
export const byNewest = (a: Entry, b: Entry) =>
  a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1;

export function topicMap(state: AppState): Map<string, Topic> {
  return new Map(state.topics.map((t) => [t.id, t]));
}

export function entriesForTopic(state: AppState, topicId: string): Entry[] {
  return state.entries.filter((e) => e.topicId === topicId).sort(byNewest);
}

export function entriesByDate(state: AppState): Map<DateKey, Entry[]> {
  const map = new Map<DateKey, Entry[]>();
  for (const e of state.entries) {
    const list = map.get(e.date);
    if (list) list.push(e);
    else map.set(e.date, [e]);
  }
  return map;
}

export function entryCounts(state: AppState): Map<string, number> {
  const counts = new Map<string, number>();
  for (const e of state.entries) counts.set(e.topicId, (counts.get(e.topicId) ?? 0) + 1);
  return counts;
}

/**
 * Consecutive days with at least one commit. A streak still counts while today
 * has no commits yet, as long as yesterday had one.
 */
export function currentStreak(state: AppState, today: DateKey): number {
  const days = new Set(state.entries.map((e) => e.date));
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

export function commitsInMonth(state: AppState, month: Month): number {
  return state.entries.filter((e) => isSameMonth(e.date, month)).length;
}

/** The most recent day before `date` that had any goals planned. */
export function previousPlannedDay(state: AppState, date: DateKey): DateKey | undefined {
  let best: DateKey | undefined;
  for (const [key, day] of Object.entries(state.days)) {
    if (key < date && day.goals.length > 0 && (!best || key > best)) best = key;
  }
  return best;
}

/** First line of a commit message. */
export const subjectOf = (message: string) => message.split('\n', 1)[0]!.trim();

/** Everything after the first line, trimmed. */
export const bodyOf = (message: string) => message.split('\n').slice(1).join('\n').trim();

/** Whether there's nothing saved at all: no topics, plans or log entries. */
export const isEmptyState = (state: AppState) =>
  state.topics.length === 0 && state.entries.length === 0 && Object.keys(state.days).length === 0;
