import type { AppState } from '../domain/types';
import { entryRows, goalRows, TABLES, topicRows, type Rows, type Table } from './rows';

/** A batch of row writes, in the shape `apply_changes()` takes. */
export interface Changes {
  upsert: Rows;
  delete: Record<Table, string[]>;
}

export const noChanges = (): Changes => ({
  upsert: { topics: [], entries: [], goals: [] },
  delete: { topics: [], entries: [], goals: [] },
});

export const isEmpty = (c: Changes) =>
  TABLES.every((t) => c.upsert[t].length === 0 && c.delete[t].length === 0);

/** Row fields are all primitives, so comparing them one by one is enough. */
function sameRow(a: object, b: object): boolean {
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  return Object.keys(x).every((k) => x[k] === y[k]);
}

function diffTable<R extends { id: string }>(prev: R[], next: R[]) {
  const before = new Map(prev.map((r) => [r.id, r]));
  const upsert = next.filter((r) => {
    const old = before.get(r.id);
    return !old || !sameRow(old, r);
  });
  const nextIds = new Set(next.map((r) => r.id));
  const remove = prev.filter((r) => !nextIds.has(r.id)).map((r) => r.id);
  return { upsert, remove };
}

/**
 * The row writes that turn `prev` into `next`. The reducer keeps untouched
 * parts of the state by reference, so unchanged tables are skipped cheaply.
 */
export function diffState(prev: AppState, next: AppState): Changes {
  const changes = noChanges();
  if (prev.topics !== next.topics) {
    const d = diffTable(topicRows(prev), topicRows(next));
    changes.upsert.topics = d.upsert;
    changes.delete.topics = d.remove;
  }
  if (prev.entries !== next.entries) {
    const d = diffTable(entryRows(prev), entryRows(next));
    changes.upsert.entries = d.upsert;
    changes.delete.entries = d.remove;
  }
  if (prev.days !== next.days) {
    const d = diffTable(goalRows(prev), goalRows(next));
    changes.upsert.goals = d.upsert;
    changes.delete.goals = d.remove;
  }
  return changes;
}

/**
 * Pending writes, one per row: the latest version of the row, or `null` to delete it.
 * Merging a newer batch over an older one keeps only the last write to each row.
 */
export type Pending = { [T in Table]: Map<string, Rows[T][number] | null> };

export const emptyPending = (): Pending => ({
  topics: new Map(),
  entries: new Map(),
  goals: new Map(),
});

export const pendingSize = (p: Pending) => TABLES.reduce((n, t) => n + p[t].size, 0);

export function addToPending(pending: Pending, changes: Changes): void {
  for (const t of TABLES) {
    const rows = pending[t] as Map<string, unknown>;
    for (const id of changes.delete[t]) rows.set(id, null);
    for (const row of changes.upsert[t]) rows.set(row.id, row);
  }
}

/** Puts back writes from a batch that failed, unless a newer write to the same row came since. */
export function restorePending(pending: Pending, failed: Pending): void {
  for (const t of TABLES) {
    const rows = pending[t] as Map<string, unknown>;
    for (const [id, row] of failed[t]) if (!rows.has(id)) rows.set(id, row);
  }
}

export function pendingToChanges(pending: Pending): Changes {
  const changes = noChanges();
  for (const t of TABLES) {
    const upsert = changes.upsert[t] as unknown[];
    for (const [id, row] of pending[t]) {
      if (row) upsert.push(row);
      else changes.delete[t].push(id);
    }
  }
  return changes;
}

/** Applies a batch to a set of rows, the way the database does. For tests and local checks. */
export function applyChanges(rows: Rows, changes: Changes): Rows {
  const apply = <R extends { id: string }>(current: R[], upsert: R[], remove: string[]) => {
    const byId = new Map(current.map((r) => [r.id, r]));
    for (const id of remove) byId.delete(id);
    for (const r of upsert) byId.set(r.id, r);
    return [...byId.values()];
  };
  return {
    topics: apply(rows.topics, changes.upsert.topics, changes.delete.topics),
    entries: apply(rows.entries, changes.upsert.entries, changes.delete.entries),
    goals: apply(rows.goals, changes.upsert.goals, changes.delete.goals),
  };
}
