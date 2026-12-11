/** A local calendar date formatted as `YYYY-MM-DD`. */
export type DateKey = string;

export const TOPIC_COLORS = ['slate', 'moss', 'plum', 'ochre', 'teal', 'rose'] as const;
export type TopicColor = (typeof TOPIC_COLORS)[number];

/** A reusable goal, such as "LeetCode" or "System design". */
export interface Topic {
  id: string;
  name: string;
  color: TopicColor;
  createdAt: number;
  archived?: boolean;
}

/** One topic planned for one day. */
export interface Goal {
  id: string;
  topicId: string;
  done: boolean;
  /** Set when the goal was committed with a message. */
  entryId?: string;
}

/** The goals for a single day, in priority order. */
export interface DayPlan {
  date: DateKey;
  goals: Goal[];
}

/** A commit-style note about what was done for a topic on a day. */
export interface Entry {
  id: string;
  topicId: string;
  date: DateKey;
  message: string;
  createdAt: number;
}

export interface AppState {
  topics: Topic[];
  days: Record<DateKey, DayPlan>;
  entries: Entry[];
}

export const emptyState = (): AppState => ({ topics: [], days: {}, entries: [] });
