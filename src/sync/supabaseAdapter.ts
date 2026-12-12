import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppState } from '../domain/types';
import type { StorageAdapter } from '../lib/storage';
import { diffState, type Changes } from './changes';
import { fromRows, type Rows } from './rows';
import { SyncQueue } from './syncQueue';

/** The narrow part of the Supabase client this adapter uses, so tests can fake it. */
export type RpcClient = Pick<SupabaseClient, 'rpc'>;

/**
 * Errors the database raised on purpose (bad data, a broken constraint, no
 * permission) won't go away by sending the same batch again. Anything else,
 * like a dropped connection or an expired token mid-refresh, is retried.
 */
export function isRetryable(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return !(typeof code === 'string' && /^(22|23|42|P0)[0-9A-Z]{3}$/.test(code));
}

/** Whether a request failed before the server answered: offline, DNS, a dropped connection. */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code !== 'string' || code === '';
}

/**
 * Keeps app state in the signed-in user's Supabase account.
 *
 * Loads everything once, then saves each change as row writes (the difference
 * from the last saved state) through a background queue. When the tab comes back
 * into view with nothing left to save, it loads again to pick up edits made on
 * other devices.
 */
export class SupabaseAdapter implements StorageAdapter {
  readonly remote = true;
  readonly sync: SyncQueue;
  private listeners = new Set<(state: AppState) => void>();
  /** Counts saves, so a load that started before one can be told apart. */
  private revision = 0;

  constructor(private readonly client: RpcClient) {
    this.sync = new SyncQueue({
      send: (changes) => this.send(changes),
      isRetryable,
      onRejected: (error) => {
        console.error('Daily Focus: the server refused some changes.', error);
        // The server's copy is now the truth: reload it so the screen matches.
        void this.refresh();
      },
    });
  }

  async load(): Promise<AppState> {
    const { data, error } = await this.client.rpc('load_state');
    if (error) throw error;
    return fromRows(data as Rows);
  }

  save(state: AppState, prev: AppState): void {
    this.revision++;
    this.sync.push(diffState(prev, state));
  }

  subscribe(onChange: (state: AppState) => void): () => void {
    this.listeners.add(onChange);
    return () => this.listeners.delete(onChange);
  }

  connect(): () => void {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void this.refresh();
    };
    this.sync.start();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('beforeunload', this.onBeforeUnload);
    return () => {
      this.sync.stop();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('beforeunload', this.onBeforeUnload);
    };
  }

  /** Loads again, unless there are local writes the server hasn't seen yet. */
  private async refresh(): Promise<void> {
    if (this.sync.busy) return;
    const revision = this.revision;
    try {
      const state = await this.load();
      // Skip it if the user changed something while it was loading.
      if (this.sync.busy || this.revision !== revision) return;
      for (const l of this.listeners) l(state);
    } catch {
      // Offline or similar: keep what's on screen.
    }
  }

  private async send(changes: Changes): Promise<void> {
    const { error } = await this.client.rpc('apply_changes', { changes });
    if (error) throw error;
  }

  private onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (this.sync.busy) event.preventDefault();
  };
}
