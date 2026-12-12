import { createContext, useContext } from 'react';
import type { AppState, DateKey, TopicColor } from '../domain/types';
import type { SyncStatus } from '../sync/syncQueue';

export interface Actions {
  addGoal(date: DateKey, name: string): void;
  removeGoal(date: DateKey, goalId: string): void;
  moveGoal(date: DateKey, goalId: string, by: -1 | 1): void;
  commitGoal(date: DateKey, goalId: string, message: string): void;
  undoGoal(date: DateKey, goalId: string): void;
  editEntry(entryId: string, message: string): void;
  copyGoals(from: DateKey, to: DateKey): void;
  logEntry(date: DateKey, topicId: string, message: string): void;
  renameTopic(topicId: string, name: string): void;
  setTopicColor(topicId: string, color: TopicColor): void;
  setTopicArchived(topicId: string, archived: boolean): void;
  replaceState(state: AppState): void;
  /** Replaces everything, like `replaceState`, and resolves once it's saved. */
  importState(state: AppState): Promise<void>;
}

/**
 * `unreachable`: the request never got an answer (offline, or the server is down).
 * `refused`: the server answered with an error, such as missing permissions.
 */
export type LoadPhase = 'loading' | 'ready' | 'unreachable' | 'refused';

export interface ContextValue {
  state: AppState;
  today: DateKey;
  actions: Actions;
  /** Whether the data has loaded. Only an account's data loads slowly or fails. */
  phase: LoadPhase;
  retryLoad(): void;
  /** Background saving to the account. Undefined in guest mode, which saves instantly. */
  sync?: SyncStatus;
}

export const AppStateContext = createContext<ContextValue | null>(null);

export function useAppState(): ContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside <AppStateProvider>');
  return ctx;
}
