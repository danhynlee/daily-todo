import { isDateKey } from '../lib/date';
import {
  TOPIC_COLORS,
  type AppState,
  type DayPlan,
  type Entry,
  type Goal,
  type Topic,
} from './types';

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export class InvalidDataError extends Error {
  constructor(detail: string) {
    super(`This isn't Daily Focus data: ${detail}.`);
    this.name = 'InvalidDataError';
  }
}

function fail(detail: string): never {
  throw new InvalidDataError(detail);
}

function topic(v: unknown, i: number): Topic {
  if (!isRec(v) || !isStr(v.id) || !isStr(v.name) || !isNum(v.createdAt))
    fail(`topic ${i + 1} is malformed`);
  const color = TOPIC_COLORS.find((c) => c === v.color) ?? 'slate';
  return {
    id: v.id,
    name: v.name,
    color,
    createdAt: v.createdAt,
    ...(v.archived === true ? { archived: true } : {}),
  };
}

function goal(v: unknown, date: string): Goal {
  if (!isRec(v) || !isStr(v.id) || !isStr(v.topicId) || typeof v.done !== 'boolean')
    fail(`a goal on ${date} is malformed`);
  return {
    id: v.id,
    topicId: v.topicId,
    done: v.done,
    ...(isStr(v.entryId) ? { entryId: v.entryId } : {}),
  };
}

function entry(v: unknown, i: number): Entry {
  if (
    !isRec(v) ||
    !isStr(v.id) ||
    !isStr(v.topicId) ||
    !isDateKey(v.date) ||
    typeof v.message !== 'string' ||
    !isNum(v.createdAt)
  )
    fail(`log entry ${i + 1} is malformed`);
  return { id: v.id, topicId: v.topicId, date: v.date, message: v.message, createdAt: v.createdAt };
}

/** Checks untrusted data (from storage or an import) and returns a clean copy. */
export function validateState(v: unknown): AppState {
  if (!isRec(v)) fail('expected an object');
  if (!Array.isArray(v.topics)) fail('missing topics');
  if (!Array.isArray(v.entries)) fail('missing entries');
  if (!isRec(v.days)) fail('missing days');

  const topics = v.topics.map(topic);
  const topicIds = new Set(topics.map((t) => t.id));
  const entries = v.entries.map(entry).filter((e) => topicIds.has(e.topicId));
  const entryIds = new Set(entries.map((e) => e.id));

  const days: Record<string, DayPlan> = {};
  for (const [date, day] of Object.entries(v.days)) {
    if (!isDateKey(date) || !isRec(day) || !Array.isArray(day.goals))
      fail(`the plan for "${date}" is malformed`);
    const goals = day.goals
      .map((g) => goal(g, date))
      .filter((g) => topicIds.has(g.topicId))
      .map((g) =>
        g.entryId && !entryIds.has(g.entryId) ? { id: g.id, topicId: g.topicId, done: false } : g,
      );
    if (goals.length) days[date] = { date, goals };
  }
  return { topics, days, entries };
}
