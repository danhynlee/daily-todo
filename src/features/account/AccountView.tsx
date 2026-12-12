import { useState, type FormEvent } from 'react';
import { isEmptyState } from '../../domain/selectors';
import { readGuestData } from '../../lib/storage';
import { useAuth } from '../../state/auth';
import { useAppState } from '../../state/context';
import styles from './AccountView.module.css';

/** Friendlier wording for the auth errors people actually run into. */
const FRIENDLY: Record<string, string> = {
  invalid_credentials: "That email and password don't match.",
  email_not_confirmed: 'Confirm your email first: check your inbox for the link.',
  user_already_exists: 'There’s already an account with that email. Sign in instead.',
  same_password: 'That’s already your password.',
  over_email_send_rate_limit: 'Too many emails sent. Wait a minute and try again.',
};

function authMessage(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && FRIENDLY[code]) return FRIENDLY[code];
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

const MIN_PASSWORD = 8;

export function AccountView() {
  const { enabled, user } = useAuth();
  if (!enabled) {
    return (
      <section className={styles.account}>
        <h1 className={styles.title}>Account</h1>
        <p className={styles.lede}>Accounts aren't set up on this copy of Daily Focus.</p>
      </section>
    );
  }
  return user ? <SignedIn email={user.email} /> : <SignIn />;
}

type Mode = 'sign-in' | 'sign-up';

function SignIn() {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(auth.error);
  /** A "check your email" message after sending a link. */
  const [sent, setSent] = useState<string>();

  const run = async (task: () => Promise<string | void>) => {
    setBusy(true);
    setError(undefined);
    try {
      const notice = await task();
      if (notice) setSent(notice);
    } catch (e) {
      setError(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const trimmed = email.trim();
  const needEmail = (action: string) => {
    if (trimmed) return false;
    setError(`Enter your email above, then ${action}.`);
    return true;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      if (mode === 'sign-in') return auth.signInWithPassword(trimmed, password);
      const { confirmEmail } = await auth.signUp(trimmed, password);
      if (confirmEmail) {
        return `We sent a link to ${trimmed}. Open it in this browser to confirm your account.`;
      }
    });
  };

  const forgot = () => {
    if (needEmail('choose “Forgot password?”')) return;
    void run(async () => {
      await auth.sendPasswordReset(trimmed);
      return `If there’s an account for ${trimmed}, we sent it a link to choose a new password. Open it in this browser.`;
    });
  };

  const emailLink = () => {
    if (needEmail('ask for a link')) return;
    void run(async () => {
      await auth.signInWithEmail(trimmed);
      return `Check ${trimmed} for a sign-in link, and open it in this browser.`;
    });
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(undefined);
  };

  const signingUp = mode === 'sign-up';

  return (
    <section className={styles.account} aria-labelledby="account-heading">
      <header className={styles.head}>
        <h1 id="account-heading" className={styles.title}>
          {signingUp ? 'Create an account' : 'Sign in'}
        </h1>
        <p className={styles.lede}>
          Keep your goals and log in an account and pick them up on any device. Without one,
          everything stays in this browser.
        </p>
      </header>

      {sent ? (
        <div className={styles.sent} role="status">
          <p>{sent}</p>
          <button type="button" className="btn btn-quiet" onClick={() => setSent(undefined)}>
            Back
          </button>
        </div>
      ) : (
        <>
          <form className={styles.form} onSubmit={submit}>
            <div className={styles.field}>
              <label htmlFor="email" className={styles.label}>
                Email
              </label>
              <input
                id="email"
                className={styles.input}
                type="email"
                required
                autoComplete={signingUp ? 'email' : 'username'}
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="password" className={styles.label}>
                Password
              </label>
              <input
                id="password"
                className={styles.input}
                type="password"
                required
                minLength={signingUp ? MIN_PASSWORD : undefined}
                autoComplete={signingUp ? 'new-password' : 'current-password'}
                aria-describedby={signingUp ? 'password-hint' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {signingUp && (
                <p id="password-hint" className={styles.hint}>
                  At least {MIN_PASSWORD} characters.
                </p>
              )}
            </div>
            <div className={styles.submitRow}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy || !trimmed || !password}
              >
                {busy ? 'One moment…' : signingUp ? 'Create account' : 'Sign in'}
              </button>
              {!signingUp && (
                <button type="button" className="btn btn-quiet" onClick={forgot} disabled={busy}>
                  Forgot password?
                </button>
              )}
            </div>
          </form>

          <p className={styles.switch}>
            {signingUp ? 'Already have an account?' : 'New here?'}{' '}
            <button
              type="button"
              className={styles.link}
              onClick={() => switchMode(signingUp ? 'sign-in' : 'sign-up')}
            >
              {signingUp ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.or} aria-hidden="true">
        or
      </div>

      <div className={styles.alternatives}>
        {auth.google && (
          <button
            type="button"
            className={`btn ${styles.google}`}
            onClick={() => void run(auth.signInWithGoogle)}
          >
            <GoogleMark />
            Continue with Google
          </button>
        )}
        <button type="button" className="btn btn-quiet" onClick={emailLink} disabled={busy}>
          Email me a sign-in link instead
        </button>
      </div>
    </section>
  );
}

function SignedIn({ email }: { email: string | undefined }) {
  const { signOut, recovering } = useAuth();
  const { state, phase, sync } = useAppState();
  const [error, setError] = useState<string>();
  const [guest] = useState(readGuestData);

  const onSignOut = () => {
    const unsaved = sync !== undefined && sync !== 'saved';
    if (unsaved && !window.confirm("Some changes haven't saved yet and will be lost. Sign out?")) {
      return;
    }
    signOut().catch((e: unknown) => setError(authMessage(e)));
  };

  return (
    <section className={styles.account} aria-labelledby="account-heading">
      <header className={styles.head}>
        <h1 id="account-heading" className={styles.title}>
          Account
        </h1>
        <p className={styles.lede}>
          Signed in as <strong>{email ?? 'you'}</strong>. Your goals and log sync to this account.
        </p>
      </header>

      {phase === 'ready' && !isEmptyState(guest) && !isEmptyState(state) && (
        <p className={styles.note}>
          This browser also has data from before you signed in. It stays here, separate from your
          account; sign out to see it, and use Export backup to keep a copy.
        </p>
      )}

      <PasswordForm recovering={recovering} />

      <div>
        <button type="button" className="btn" onClick={onSignOut}>
          Sign out
        </button>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function PasswordForm({ recovering }: { recovering: boolean }) {
  const { setPassword } = useAuth();
  const [password, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string }>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setStatus(undefined);
    try {
      await setPassword(password);
      setValue('');
      setStatus({ ok: true, text: 'Password saved. Use it to sign in next time.' });
    } catch (e) {
      setStatus({ ok: false, text: authMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className={styles.form}
      onSubmit={submit}
      aria-labelledby="password-heading"
      data-highlight={recovering || undefined}
    >
      <h2 id="password-heading" className={styles.subtitle}>
        {recovering ? 'Choose a new password' : 'Password'}
      </h2>
      <p className={styles.hint}>
        {recovering
          ? 'You signed in from a reset link. Set a new password to finish.'
          : 'Set a password to sign in without waiting for an email link. If you already have one, this changes it.'}
      </p>
      <div className={styles.field}>
        <label htmlFor="new-password" className={styles.label}>
          New password
        </label>
        <div className={styles.row}>
          <input
            id="new-password"
            className={styles.input}
            type="password"
            required
            minLength={MIN_PASSWORD}
            autoComplete="new-password"
            autoFocus={recovering}
            value={password}
            onChange={(e) => setValue(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || password.length < MIN_PASSWORD}
          >
            {busy ? 'Saving…' : 'Save password'}
          </button>
        </div>
        <p className={styles.hint}>At least {MIN_PASSWORD} characters.</p>
      </div>
      {status && (
        <p className={status.ok ? styles.ok : styles.error} role={status.ok ? 'status' : 'alert'}>
          {status.text}
        </p>
      )}
    </form>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}
