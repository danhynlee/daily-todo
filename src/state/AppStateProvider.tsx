import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { reducer } from '../domain/reducer';
import type { DateKey } from '../domain/types';
import { todayKey } from '../lib/date';
import { newId } from '../lib/id';
import { LocalStorageAdapter, type StorageAdapter } from '../lib/storage';
import { AppStateContext, type Actions } from './context';

/** Today's date, kept current across midnight and when the tab wakes up. */
function useToday(): DateKey {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const check = () => setToday(todayKey());
    const timer = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}

interface ProviderProps {
  children: ReactNode;
  storage?: StorageAdapter;
}

export function AppStateProvider({ children, storage }: ProviderProps) {
  const [adapter] = useState<StorageAdapter>(() => storage ?? new LocalStorageAdapter());
  const [state, dispatch] = useReducer(reducer, adapter, (a) => a.load());
  const today = useToday();

  useEffect(() => {
    adapter.save(state);
  }, [adapter, state]);

  useEffect(
    () => adapter.subscribe?.((next) => dispatch({ type: 'replaceState', state: next })),
    [adapter],
  );

  // Lets actions read the latest state without being recreated on every change.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const actions = useMemo<Actions>(
    () => ({
      addGoal: (date, name) =>
        dispatch({
          type: 'addGoal',
          date,
          name,
          goalId: newId(),
          topicId: newId(),
          now: Date.now(),
        }),
      removeGoal: (date, goalId) => dispatch({ type: 'removeGoal', date, goalId }),
      moveGoal: (date, goalId, by) => dispatch({ type: 'moveGoal', date, goalId, by }),
      commitGoal: (date, goalId, message) =>
        dispatch({ type: 'commitGoal', date, goalId, message, entryId: newId(), now: Date.now() }),
      undoGoal: (date, goalId) => dispatch({ type: 'undoGoal', date, goalId }),
      editEntry: (entryId, message) => dispatch({ type: 'editEntry', entryId, message }),
      copyGoals: (from, to) =>
        dispatch({
          type: 'copyGoals',
          from,
          to,
          goalIds: (stateRef.current.days[from]?.goals ?? []).map(() => newId()),
        }),
      logEntry: (date, topicId, message) =>
        dispatch({
          type: 'logEntry',
          date,
          topicId,
          message,
          goalId: newId(),
          entryId: newId(),
          now: Date.now(),
        }),
      renameTopic: (topicId, name) => dispatch({ type: 'renameTopic', topicId, name }),
      setTopicColor: (topicId, color) => dispatch({ type: 'setTopicColor', topicId, color }),
      setTopicArchived: (topicId, archived) =>
        dispatch({ type: 'setTopicArchived', topicId, archived }),
      replaceState: (next) => dispatch({ type: 'replaceState', state: next }),
    }),
    [],
  );

  const value = useMemo(() => ({ state, today, actions }), [state, today, actions]);
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}
