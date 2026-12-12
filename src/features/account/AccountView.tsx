import { useState, type FormEvent } from 'react';
import { isEmptyState } from '../../domain/selectors';
import { readGuestData } from '../../lib/storage';
import { useAuth } from '../../state/auth';
import { useAppState } from '../../state/context';
import styles from './AccountView.module.css';

const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Try again.';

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

function SignIn() {
  const { signInWithEmail, signInWithGoogle, error: redirectError } = useAuth();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(redirectError);

  const sendLink = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await signInWithEmail(email.trim());
      setSentTo(email.trim());
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError(undefined);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(message(e));
    }
  };

  return (
    <section className={styles.account} aria-labelledby="account-heading">
      <header className={styles.head}>
        <h1 id="account-heading" className={styles.title}>
          Sign in
        </h1>
        <p className={styles.lede}>
          Keep your goals and log in an account and pick them up on any device. Without one,
          everything stays in this browser.
        </p>
      </header>

      {sentTo ? (
        <div className={styles.sent} role="status">
          <p>
            Check <strong>{sentTo}</strong> for a sign-in link, and open it in this browser.
          </p>
          <button type="button" className="btn btn-quiet" onClick={() => setSentTo(undefined)}>
            Use a different email
          </button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={sendLink}>
          <label htmlFor="email" className={styles.label}>
            Email
          </label>
          <div className={styles.row}>
            <input
              id="email"
              className={styles.input}
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !email.trim()}>
              {busy ? 'Sending…' : 'Email me a link'}
            </button>
          </div>
        </form>
      )}

      <div className={styles.or} aria-hidden="true">
        or
      </div>

      <button type="button" className={`btn ${styles.google}`} onClick={google}>
        <GoogleMark />
        Continue with Google
      </button>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function SignedIn({ email }: { email: string | undefined }) {
  const { signOut } = useAuth();
  const { state, phase, sync } = useAppState();
  const [error, setError] = useState<string>();
  const [guest] = useState(readGuestData);

  const onSignOut = () => {
    const unsaved = sync !== undefined && sync !== 'saved';
    if (unsaved && !window.confirm("Some changes haven't saved yet and will be lost. Sign out?")) {
      return;
    }
    signOut().catch((e: unknown) => setError(message(e)));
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
