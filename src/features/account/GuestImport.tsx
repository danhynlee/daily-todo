import { useState } from 'react';
import { isEmptyState } from '../../domain/selectors';
import { clearGuestData, readGuestData } from '../../lib/storage';
import { useAuth } from '../../state/auth';
import { useAppState } from '../../state/context';
import styles from './GuestImport.module.css';

const DISMISSED_KEY = 'daily-focus:guest-import-dismissed';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Offers to move what a guest saved in this browser into their new account.
 * Shown only while the account is empty, so it never mixes two sets of data.
 */
export function GuestImport() {
  const { user } = useAuth();
  const { state, phase, actions } = useAppState();
  const [guest, setGuest] = useState(readGuestData);
  const [dismissed, setDismissed] = useState(
    () => !!user && sessionStorage.getItem(DISMISSED_KEY) === user.id,
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string }>();

  if (result) {
    return (
      <div className={styles.banner} role={result.ok ? 'status' : 'alert'}>
        <p className={result.ok ? undefined : styles.error}>{result.text}</p>
        <button type="button" className="btn btn-quiet" onClick={() => setResult(undefined)}>
          OK
        </button>
      </div>
    );
  }

  if (!user || dismissed || phase !== 'ready' || isEmptyState(guest) || !isEmptyState(state)) {
    return null;
  }

  const summary = `${count(guest.topics.length, 'topic', 'topics')} and ${count(guest.entries.length, 'log entry', 'log entries')}`;

  const upload = async () => {
    setBusy(true);
    try {
      await actions.importState(guest);
      clearGuestData();
      setGuest(readGuestData());
      setResult({ ok: true, text: `Moved ${summary} into your account.` });
    } catch {
      setResult({
        ok: false,
        text: "Couldn't upload this browser's data. It's still here; try again later.",
      });
    } finally {
      setBusy(false);
    }
  };

  const notNow = () => {
    sessionStorage.setItem(DISMISSED_KEY, user.id);
    setDismissed(true);
  };

  return (
    <div className={styles.banner} role="region" aria-label="Move this browser's data">
      <p>
        This browser has <strong>{summary}</strong> from before you signed in. Move them into your
        account?
      </p>
      <div className={styles.actions}>
        <button type="button" className="btn btn-primary" onClick={upload} disabled={busy}>
          {busy ? 'Moving…' : 'Move to account'}
        </button>
        <button type="button" className="btn btn-quiet" onClick={notNow} disabled={busy}>
          Not now
        </button>
      </div>
    </div>
  );
}
