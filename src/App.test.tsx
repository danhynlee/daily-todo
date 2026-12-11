import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { emptyState, type AppState } from './domain/types';
import type { StorageAdapter } from './lib/storage';
import { AppStateProvider } from './state/AppStateProvider';

function memoryStorage(initial: AppState = emptyState()): StorageAdapter & { saved: AppState } {
  const store = {
    saved: initial,
    load: () => store.saved,
    save: (s: AppState) => {
      store.saved = s;
    },
  };
  return store;
}

function renderApp(storage = memoryStorage()) {
  render(
    <AppStateProvider storage={storage}>
      <App />
    </AppStateProvider>,
  );
  return { storage, user: userEvent.setup() };
}

describe('Daily Focus', () => {
  it('plans goals, commits one with a message, and shows it in the log', async () => {
    const { storage, user } = renderApp();

    const input = screen.getByLabelText('Add a goal for today');
    await user.type(input, 'LeetCode{Enter}');
    await user.type(input, 'System design{Enter}');

    const list = screen.getByRole('list', { name: /today's goals/i });
    expect(
      within(list)
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(['LeetCode', 'System design']);

    await user.click(screen.getByRole('button', { name: 'Move System design up' }));
    expect(within(list).getAllByRole('heading')[0]).toHaveTextContent('System design');

    await user.click(screen.getByRole('button', { name: 'Mark LeetCode done' }));
    const box = screen.getByLabelText('What did you do for LeetCode?');
    await user.type(box, 'Two Sum and Valid Anagram{Enter}Hash maps for counting');
    await user.click(screen.getByRole('button', { name: 'Commit' }));

    expect(screen.getByText('1 of 2 done')).toBeInTheDocument();
    expect(screen.getByText('Two Sum and Valid Anagram')).toBeInTheDocument();
    expect(storage.saved.entries).toHaveLength(1);
    expect(storage.saved.entries[0]!.message).toBe(
      'Two Sum and Valid Anagram\nHash maps for counting',
    );

    await user.click(screen.getByRole('link', { name: 'Log' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'LeetCode' })).toBeInTheDocument();
    expect(screen.getByText('1 commit since', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('Hash maps for counting')).toBeInTheDocument();
  });

  it('undoing a commit removes its log entry', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { storage, user } = renderApp();
    await user.type(screen.getByLabelText('Add a goal for today'), 'Learning{Enter}');
    await user.click(screen.getByRole('button', { name: 'Mark done' }));
    await user.type(screen.getByLabelText('What did you do for Learning?'), 'Read about CRDTs');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(storage.saved.entries).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(storage.saved.entries).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Mark Learning done' })).toBeInTheDocument();
  });

  it('shows committed days on the calendar', async () => {
    const { user } = renderApp();
    await user.type(screen.getByLabelText('Add a goal for today'), 'Learning{Enter}');
    await user.click(screen.getByRole('button', { name: 'Mark done' }));
    await user.type(screen.getByLabelText('What did you do for Learning?'), 'Vite internals');
    await user.click(screen.getByRole('button', { name: 'Commit' }));

    await user.click(screen.getByRole('link', { name: 'Calendar' }));
    expect(await screen.findByText(/1-day streak/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /1 commit/, pressed: true })).toBeInTheDocument();
    expect(screen.getByText('Vite internals')).toBeInTheDocument();
  });
});
