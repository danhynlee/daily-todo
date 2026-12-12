import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { reducer } from './domain/reducer';
import { emptyState } from './domain/types';
import { todayKey } from './lib/date';
import { LocalStorageAdapter, STORAGE_KEY } from './lib/storage';
import { toRows } from './sync/rows';
import { SupabaseAdapter } from './sync/supabaseAdapter';
import { AuthContext, guestOnly, type AuthValue } from './state/auth';
import { AppStateProvider } from './state/AppStateProvider';
import { fakeServer } from './test/fakeServer';

const signedIn: AuthValue = {
  ...guestOnly,
  enabled: true,
  user: { id: 'u1', email: 'dana@example.com' },
};

function renderSignedIn(server: ReturnType<typeof fakeServer>, children: ReactNode = <App />) {
  const adapter = new SupabaseAdapter(server.client);
  render(
    <AuthContext.Provider value={signedIn}>
      <AppStateProvider storage={adapter}>{children}</AppStateProvider>
    </AuthContext.Provider>,
  );
  return { adapter, user: userEvent.setup() };
}

const today = todayKey();

describe('Daily Focus, signed in', () => {
  it('loads the account, then saves edits to it', async () => {
    const saved = reducer(emptyState(), {
      type: 'addGoal',
      date: today,
      name: 'LeetCode',
      goalId: 'g1',
      topicId: 't1',
      now: 1,
    });
    const server = fakeServer(toRows(saved));
    const { user, adapter } = renderSignedIn(server);

    expect(screen.getByText('Loading your data…')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'LeetCode' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Add a goal for today'), 'System design{Enter}');
    expect(screen.getByText('Saving…')).toBeInTheDocument();
    await adapter.sync.settled();

    expect(await screen.findByText('Synced to your account')).toBeInTheDocument();
    expect(server.rows.topics.map((t) => t.name)).toEqual(['LeetCode', 'System design']);
    expect(server.calls).toEqual(['load_state', 'apply_changes']);
    // Guest data in this browser is left alone.
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('offers to move guest data into an empty account', async () => {
    const guest = reducer(emptyState(), {
      type: 'addGoal',
      date: today,
      name: 'Reading',
      goalId: 'g1',
      topicId: 't1',
      now: 1,
    });
    new LocalStorageAdapter().save(guest);
    const server = fakeServer();
    const { user } = renderSignedIn(server);

    await user.click(await screen.findByRole('button', { name: 'Move to account' }));

    expect(
      await screen.findByText('Moved 1 topic and 0 log entries into your account.'),
    ).toBeInTheDocument();
    expect(server.rows.topics.map((t) => t.name)).toEqual(['Reading']);
    expect(screen.getByRole('heading', { name: 'Reading' })).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('shows a retry when the account cannot be loaded', async () => {
    const server = fakeServer();
    let down = true;
    const rpc = server.client.rpc.bind(server.client);
    server.client.rpc = ((fn: string, args?: object) =>
      down
        ? Promise.resolve({ data: null, error: { code: '', message: 'Failed to fetch' } })
        : rpc(fn, args)) as typeof server.client.rpc;
    const original = console.error;
    console.error = () => {};
    const { user } = renderSignedIn(server);

    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByText(/Couldn't reach the server/)).toBeInTheDocument();
    down = false;
    await user.click(retry);
    expect(await screen.findByText(/Nothing planned yet/)).toBeInTheDocument();
    console.error = original;
  });
});

describe('Daily Focus, guest with accounts available', () => {
  it('points to sign-in from the footer and the nav', async () => {
    render(
      <AuthContext.Provider value={{ ...guestOnly, enabled: true }}>
        <AppStateProvider>
          <App />
        </AppStateProvider>
      </AuthContext.Provider>,
    );
    const links = screen.getAllByRole('link', { name: 'Sign in' });
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#/account', '#/account']);
    expect(screen.getByText(/Saved in this browser only/)).toBeInTheDocument();
  });
});
