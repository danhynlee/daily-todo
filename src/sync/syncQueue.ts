import {
  addToPending,
  emptyPending,
  isEmpty,
  pendingSize,
  pendingToChanges,
  restorePending,
  type Changes,
  type Pending,
} from './changes';

export type SyncStatus = 'saved' | 'saving' | 'offline' | 'error';

export interface SyncQueueOptions {
  /** Sends one batch. Rejects if it wasn't saved. */
  send(changes: Changes): Promise<void>;
  /** Whether a failed batch is worth sending again, or was refused for good. */
  isRetryable?(error: unknown): boolean;
  /** Called when a batch is refused for good. Its writes are dropped. */
  onRejected?(error: unknown): void;
  /** Waits this long after a change so quick edits go out together. */
  batchMs?: number;
  retryBaseMs?: number;
  retryMaxMs?: number;
}

/**
 * Sends writes in the background, in order, one batch at a time.
 *
 * Writes made while a batch is in flight wait for the next one, and repeated
 * writes to the same row collapse into the last. A failed batch is retried with
 * exponential backoff, and straight away when the browser comes back online.
 */
export class SyncQueue {
  private pending: Pending = emptyPending();
  private inFlight = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private attempt = 0;
  private current: SyncStatus = 'saved';
  private listeners = new Set<(s: SyncStatus) => void>();
  private waiters: { resolve(): void; reject(e: unknown): void }[] = [];
  private running = false;

  constructor(private readonly options: SyncQueueOptions) {}

  get status(): SyncStatus {
    return this.current;
  }

  /** Whether some writes haven't been saved yet. */
  get busy(): boolean {
    return this.inFlight || pendingSize(this.pending) > 0;
  }

  subscribe(listener: (status: SyncStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  push(changes: Changes): void {
    if (isEmpty(changes)) return;
    addToPending(this.pending, changes);
    if (this.current !== 'offline') this.setStatus('saving');
    if (!this.inFlight && this.attempt === 0) this.schedule(this.options.batchMs ?? 250);
  }

  /** Resolves once everything pushed so far is saved; rejects if some of it is refused. */
  settled(): Promise<void> {
    if (!this.busy) return Promise.resolve();
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }

  /** Sends what's pending now instead of waiting. */
  flushNow(): void {
    this.schedule(0);
  }

  /** Starts sending. Writes pushed before this wait until it's called. */
  start(): void {
    if (this.running) return;
    this.running = true;
    window.addEventListener('online', this.onOnline);
    if (pendingSize(this.pending) > 0) this.flushNow();
  }

  /** Stops sending. Pending writes are kept, and go out if it starts again. */
  stop(): void {
    this.running = false;
    clearTimeout(this.timer);
    window.removeEventListener('online', this.onOnline);
  }

  private onOnline = () => {
    if (pendingSize(this.pending) > 0 && !this.inFlight) {
      this.attempt = 0;
      this.flushNow();
    }
  };

  private schedule(ms: number) {
    if (!this.running) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  private setStatus(status: SyncStatus) {
    if (status === this.current) return;
    this.current = status;
    for (const l of this.listeners) l(status);
  }

  private async flush(): Promise<void> {
    if (!this.running || this.inFlight || pendingSize(this.pending) === 0) return;
    const batch = this.pending;
    this.pending = emptyPending();
    this.inFlight = true;
    try {
      await this.options.send(pendingToChanges(batch));
      this.attempt = 0;
      this.inFlight = false;
      this.afterBatch();
    } catch (error) {
      this.inFlight = false;
      if (this.options.isRetryable?.(error) ?? true) {
        restorePending(this.pending, batch);
        this.attempt++;
        this.setStatus(navigator.onLine === false ? 'offline' : 'error');
        const base = this.options.retryBaseMs ?? 1000;
        this.schedule(Math.min(base * 2 ** (this.attempt - 1), this.options.retryMaxMs ?? 30_000));
      } else {
        this.attempt = 0;
        this.setStatus('error');
        this.options.onRejected?.(error);
        const waiters = this.waiters.splice(0);
        for (const w of waiters) w.reject(error);
        if (pendingSize(this.pending) > 0) this.flushNow();
      }
    }
  }

  private afterBatch() {
    if (pendingSize(this.pending) > 0) {
      this.flushNow();
      return;
    }
    this.setStatus('saved');
    const waiters = this.waiters.splice(0);
    for (const w of waiters) w.resolve();
  }
}
