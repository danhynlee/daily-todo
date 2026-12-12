import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppStateProvider } from '../../state/AppStateProvider';
import { AuthContext, guestOnly, type AuthValue } from '../../state/auth';
import { AccountView } from './AccountView';

function renderAccount(overrides: Partial<AuthValue> = {}) {
  const auth: AuthValue = {
    ...guestOnly,
    enabled: true,
    signInWithPassword: vi.fn(() => Promise.resolve()),
    signUp: vi.fn(() => Promise.resolve({ confirmEmail: true })),
    signInWithEmail: vi.fn(() => Promise.resolve()),
    sendPasswordReset: vi.fn(() => Promise.resolve()),
    setPassword: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
  render(
    <AuthContext.Provider value={auth}>
      <AppStateProvider>
        <AccountView />
      </AppStateProvider>
    </AuthContext.Provider>,
  );
  return { auth, user: userEvent.setup() };
}

describe('Sign in', () => {
  it('signs in with email and password', async () => {
    const { auth, user } = renderAccount();
    await user.type(screen.getByLabelText('Email'), ' dana@example.com ');
    await user.type(screen.getByLabelText('Password'), 'hunter22');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(auth.signInWithPassword).toHaveBeenCalledWith('dana@example.com', 'hunter22');
  });

  it('explains a wrong password in plain words', async () => {
    const wrong = Object.assign(new Error('Invalid login credentials'), {
      code: 'invalid_credentials',
    });
    const { user } = renderAccount({ signInWithPassword: () => Promise.reject(wrong) });
    await user.type(screen.getByLabelText('Email'), 'dana@example.com');
    await user.type(screen.getByLabelText('Password'), 'nope');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "That email and password don't match.",
    );
  });

  it('creates an account and asks to confirm the email', async () => {
    const { auth, user } = renderAccount();
    await user.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Email'), 'dana@example.com');
    await user.type(screen.getByLabelText('Password'), 'long enough');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(auth.signUp).toHaveBeenCalledWith('dana@example.com', 'long enough');
    expect(await screen.findByRole('status')).toHaveTextContent(/confirm your account/);
  });

  it('sends a reset link or a sign-in link to the email entered', async () => {
    const { auth, user } = renderAccount();
    await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Enter your email/);
    expect(auth.sendPasswordReset).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Email'), 'dana@example.com');
    await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
    expect(auth.sendPasswordReset).toHaveBeenCalledWith('dana@example.com');
    expect(await screen.findByRole('status')).toHaveTextContent(/choose a new password/);

    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: 'Email me a sign-in link instead' }));
    expect(auth.signInWithEmail).toHaveBeenCalledWith('dana@example.com');
  });
});

describe('Google sign-in', () => {
  it('is offered only once it is turned on', () => {
    renderAccount();
    expect(screen.queryByRole('button', { name: /Google/ })).not.toBeInTheDocument();
  });

  it('shows its button when turned on', () => {
    renderAccount({ google: true });
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  });
});

describe('Account', () => {
  const signedIn = { user: { id: 'u1', email: 'dana@example.com' } };

  it('sets a password', async () => {
    const { auth, user } = renderAccount(signedIn);
    const save = screen.getByRole('button', { name: 'Save password' });
    await user.type(screen.getByLabelText('New password'), 'short');
    expect(save).toBeDisabled();

    await user.type(screen.getByLabelText('New password'), ' and long');
    await user.click(save);
    expect(auth.setPassword).toHaveBeenCalledWith('short and long');
    expect(await screen.findByRole('status')).toHaveTextContent('Password saved');
  });

  it('asks for a new password after a reset link', () => {
    renderAccount({ ...signedIn, recovering: true });
    expect(screen.getByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument();
    expect(screen.getByLabelText('New password')).toHaveFocus();
  });
});
