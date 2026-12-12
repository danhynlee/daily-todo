import { emptyState, type AppState } from '../domain/types';
import { validateState } from '../domain/validate';
import type { SyncStatus } from '../sync/syncQueue';

export const STORAGE_KEY = 'daily-focus';
export const SCHEMA_VERSION = 1;

/** Background saving, for adapters that save over the network. */
export interface SyncState {
  readonly status: SyncStatus;
  subscribe(listener: (status: SyncStatus) => void): () => void;
  /** Resolves once everything saved so far has reached the server. */
  settled(): Promise<void>;
}

/** Where app state lives: this browser (guest) or the user's account. */
export interface StorageAdapter {
  /** Set by adapters that load over the network: their `load` returns a promise. */
  readonly remote?: boolean;
  load(): AppState | Promise<AppState>;
  /** Saves `state`. `prev` is the state last loaded or saved, for adapters that write changes only. */
  save(state: AppState, prev: AppState): void;
  /** Calls `onChange` when the data changes somewhere else. Returns an unsubscribe function. */
  subscribe?(onChange: (state: AppState) => void): () => void;
  sync?: SyncState;
  /** Starts background work (listeners, timers). Returns a function that stops it. */
  connect?(): () => void;
}

interface Envelope {
  version: number;
  data: unknown;
}

/** Upgrades stored data from any older schema version to the current one. */
export function migrate(raw: unknown): AppState {
  const envelope = raw as Partial<Envelope> | null;
  if (!envelope || typeof envelope.version !== 'number') return validateState(raw);
  if (envelope.version > SCHEMA_VERSION) {
    throw new Error(
      `This data was saved by a newer version of Daily Focus (v${envelope.version}). Update the app to open it.`,
    );
  }
  // Version 1 is the first schema. Future versions add steps here, e.g.
  // if (version === 1) data = v1ToV2(data);
  return validateState(envelope.data);
}

export const serialize = (state: AppState): string =>
  JSON.stringify({ version: SCHEMA_VERSION, data: state } satisfies Envelope);

export class LocalStorageAdapter implements StorageAdapter {
  constructor(
    private readonly storage: Storage = window.localStorage,
    private readonly key: string = STORAGE_KEY,
  ) {}

  load(): AppState {
    const raw = this.storage.getItem(this.key);
    if (raw === null) return emptyState();
    try {
      return migrate(JSON.parse(raw));
    } catch (error) {
      // Never overwrite data we can't read. Keep a copy so it can be recovered by hand.
      this.storage.setItem(`${this.key}:unreadable:${Date.now()}`, raw);
      console.error('Daily Focus could not read saved data; a copy was kept.', error);
      return emptyState();
    }
  }

  save(state: AppState): void {
    this.storage.setItem(this.key, serialize(state));
  }

  subscribe(onChange: (state: AppState) => void): () => void {
    const handler = (event: StorageEvent) => {
      if (event.key !== this.key || event.newValue === null) return;
      try {
        onChange(migrate(JSON.parse(event.newValue)));
      } catch {
        // Ignore unreadable updates from other tabs.
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }
}

/** What a guest saved in this browser, which stays here even while someone is signed in. */
export const readGuestData = (storage: Storage = window.localStorage): AppState =>
  new LocalStorageAdapter(storage).load();

export const clearGuestData = (storage: Storage = window.localStorage) =>
  storage.removeItem(STORAGE_KEY);
