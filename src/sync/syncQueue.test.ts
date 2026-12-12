import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { noChanges, type Changes } from './changes';
import type { TopicRow } from './rows';
import { SyncQueue, type SyncStatus } from './syncQueue';

const topic = (id: string, name = id): TopicRow => ({
  id,
  name,
  color: 'slate',
  archived: false,
  created_at: '2026-12-12T00:00:00.000Z',
});
const upsertTopics = (...rows: TopicRow[]): Changes => {
  const c = noChanges();
  c.upsert.topics = rows;
  return c;
};
const names = (c: Changes) => c.upsert.topics.map((t) => t.name);

function setup(
  send: (c: Changes) => Promise<void>,
  extra: Partial<ConstructorParameters<typeof SyncQueue>[0]> = {},
) {
  const sent: Changes[] = [];
  const statuses: SyncStatus[] = [];
  const queue = new SyncQueue({
    send: (c) => {
      sent.push(c);
      return send(c);
    },
    batchMs: 100,
    retryBaseMs: 1000,
    retryMaxMs: 4000,
    ...extra,
  });
  queue.subscribe((s) => statuses.push(s));
  queue.start();
  return { queue, sent, statuses };
}

describe('SyncQueue', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('batches quick edits into one write, keeping the last version of each row', async () => {
    const { queue, sent, statuses } = setup(() => Promise.resolve());
    queue.push(upsertTopics(topic('a', 'One')));
    queue.push(upsertTopics(topic('a', 'Uno'), topic('b')));
    expect(queue.status).toBe('saving');

    await vi.advanceTimersByTimeAsync(100);
    expect(sent.map(names)).toEqual([['Uno', 'b']]);
    expect(statuses).toEqual(['saving', 'saved']);
    await expect(queue.settled()).resolves.toBeUndefined();
  });

  it('holds writes made during a send for the next batch', async () => {
    let release!: () => void;
    const { queue, sent } = setup(() => new Promise<void>((resolve) => (release = resolve)));
    queue.push(upsertTopics(topic('a')));
    await vi.advanceTimersByTimeAsync(100);
    queue.push(upsertTopics(topic('b')));
    const done = queue.settled();
    expect(sent).toHaveLength(1);

    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(sent.map(names)).toEqual([['a'], ['b']]);
    release();
    await expect(done).resolves.toBeUndefined();
    expect(queue.status).toBe('saved');
  });

  it('retries a failed send with backoff, merging newer writes in', async () => {
    let fail = 2;
    const { queue, sent } = setup(() =>
      fail-- > 0 ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(),
    );
    queue.push(upsertTopics(topic('a', 'One')));
    await vi.advanceTimersByTimeAsync(100);
    expect(queue.status).toBe('error');

    queue.push(upsertTopics(topic('a', 'Two'), topic('b')));
    await vi.advanceTimersByTimeAsync(999);
    expect(sent).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(sent).toHaveLength(2);

    await vi.advanceTimersByTimeAsync(2000);
    expect(sent.map(names)).toEqual([['One'], ['Two', 'b'], ['Two', 'b']]);
    expect(queue.status).toBe('saved');
  });

  it('reports offline, and sends as soon as the browser is back online', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    let online = false;
    const { queue, sent } = setup(() =>
      online ? Promise.resolve() : Promise.reject(new TypeError('Failed to fetch')),
    );
    queue.push(upsertTopics(topic('a')));
    await vi.advanceTimersByTimeAsync(100);
    expect(queue.status).toBe('offline');

    online = true;
    vi.stubGlobal('navigator', { onLine: true });
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toHaveLength(2);
    expect(queue.status).toBe('saved');
  });

  it('drops a batch the server refuses for good and says so', async () => {
    const onRejected = vi.fn();
    const refusal = { code: '23505', message: 'duplicate key' };
    const { queue, sent } = setup(() => Promise.reject(refusal), {
      isRetryable: () => false,
      onRejected,
    });
    queue.push(upsertTopics(topic('a')));
    const done = queue.settled();
    const outcome = expect(done).rejects.toBe(refusal);
    await vi.advanceTimersByTimeAsync(10_000);
    await outcome;
    expect(sent).toHaveLength(1);
    expect(onRejected).toHaveBeenCalledWith(refusal);
    expect(queue.status).toBe('error');
    expect(queue.busy).toBe(false);
  });

  it('keeps writes while stopped and sends them when started again', async () => {
    const { queue, sent } = setup(() => Promise.resolve());
    queue.stop();
    queue.push(upsertTopics(topic('a')));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent).toHaveLength(0);
    queue.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toHaveLength(1);
  });
});
