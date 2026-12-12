import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { reducer } from '../domain/reducer';
import { emptyState, type AppState, type DateKey } from '../domain/types';
import { todayKey } from '../lib/date';
import { newId } from '../lib/id';
import { LocalStorageAdapter, type StorageAdapter } from '../lib/storage';
import { isNetworkError } from '../sync/supabaseAdapter';
import { AppStateContext, type Actions, type ContextValue, type LoadPhase } from './context';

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

const noSync = () => () => {};

export function AppStateProvider({ children, storage }: ProviderProps) {
  const [adapter] = useState<StorageAdapter>(() => storage ?? new LocalStorageAdapter());
  // Browser storage loads instantly, so it's read up front; an account loads in an effect.
  const [initial] = useState(() => (adapter.remote ? undefined : (adapter.load() as AppState)));
  const [state, dispatch] = useReducer(reducer, initial ?? emptyState());
  const [phase, setPhase] = useState<LoadPhase>(initial ? 'ready' : 'loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const today = useToday();

  /** The state the adapter last loaded or saved. Changes are saved relative to it. */
  const synced = useRef<AppState>(state);

  // Data from the adapter (a load, or a change made elsewhere) is already saved,
  // so it's recorded as synced before it replaces what's on screen.
  const receive = useCallback((next: AppState) => {
    synced.current = next;
    dispatch({ type: 'replaceState', state: next });
  }, []);

  useEffect(() => {
    if (!adapter.remote) return;
    let active = true;
    Promise.resolve(adapter.load()).then(
      (loaded) => {
        if (!active) return;
        receive(loaded);
        setPhase('ready');
      },
      (error: unknown) => {
        if (!active) return;
        console.error('Daily Focus could not load your data.', error);
        setPhase(isNetworkError(error) ? 'unreachable' : 'refused');
      },
    );
    return () => {
      active = false;
    };
  }, [adapter, receive, loadAttempt]);

  useEffect(() => {
    if (phase !== 'ready' || state === synced.current) return;
    adapter.save(state, synced.current);
    synced.current = state;
  }, [adapter, phase, state]);

  useEffect(() => adapter.connect?.(), [adapter]);
  useEffect(() => adapter.subscribe?.(receive), [adapter, receive]);

  const subscribeSync = useCallback(
    (listener: () => void) => adapter.sync?.subscribe(listener) ?? noSync(),
    [adapter],
  );
  const sync = useSyncExternalStore(subscribeSync, () => adapter.sync?.status);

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
      importState: async (next) => {
        adapter.save(next, synced.current);
        receive(next);
        await adapter.sync?.settled();
      },
    }),
    [adapter, receive],
  );

  const retryLoad = useCallback(() => {
    setPhase('loading');
    setLoadAttempt((n) => n + 1);
  }, []);
  const value = useMemo<ContextValue>(
    () => ({ state, today, actions, phase, retryLoad, ...(sync ? { sync } : {}) }),
    [state, today, actions, phase, retryLoad, sync],
  );
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}
