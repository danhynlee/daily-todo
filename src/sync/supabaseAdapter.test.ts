import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reducer } from '../domain/reducer';
import { emptyState } from '../domain/types';
import { fakeServer } from '../test/fakeServer';
import { isNetworkError, isRetryable, SupabaseAdapter } from './supabaseAdapter';

describe('SupabaseAdapter', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('loads the account and saves each change as row writes', async () => {
    const server = fakeServer();
    const adapter = new SupabaseAdapter(server.client);
    const disconnect = adapter.connect();

    const loaded = await adapter.load();
    const next = reducer(loaded, {
      type: 'addGoal',
      date: '2026-12-12',
      name: 'LeetCode',
      goalId: 'g1',
      topicId: 't1',
      now: 1,
    });
    adapter.save(next, loaded);
    await vi.runAllTimersAsync();

    expect(server.calls).toEqual(['load_state', 'apply_changes']);
    expect(await adapter.load()).toEqual(next);
    disconnect();
  });

  it('reloads after the server refuses a batch, so the screen matches the account', async () => {
    const server = fakeServer();
    const adapter = new SupabaseAdapter(server.client);
    const disconnect = adapter.connect();
    const onChange = vi.fn();
    adapter.subscribe(onChange);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const loaded = await adapter.load();
    server.fail = { code: '23505', message: 'duplicate key' };
    adapter.save(
      reducer(loaded, {
        type: 'addGoal',
        date: '2026-12-12',
        name: 'X',
        goalId: 'g',
        topicId: 't',
        now: 1,
      }),
      loaded,
    );
    await vi.runAllTimersAsync();

    expect(adapter.sync.status).toBe('error');
    expect(onChange).toHaveBeenCalledWith(emptyState());
    disconnect();
  });

  it('tells network failures from server errors', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetworkError({ code: '', message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(isNetworkError({ code: '42501', message: 'permission denied for table topics' })).toBe(
      false,
    );
  });

  it('tells lasting refusals from passing failures', () => {
    expect(isRetryable({ code: '23505' })).toBe(false);
    expect(isRetryable({ code: '42501' })).toBe(false);
    expect(isRetryable({ code: '', message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(isRetryable({ code: 'PGRST301' })).toBe(true);
    expect(isRetryable(new TypeError('Failed to fetch'))).toBe(true);
  });
});
