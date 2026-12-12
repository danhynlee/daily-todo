import { useRef, useState, type ChangeEvent } from 'react';
import { downloadBackup, parseBackup } from '../lib/backup';
import { href } from '../lib/route';
import type { SyncStatus } from '../sync/syncQueue';
import { useAuth } from '../state/auth';
import { useAppState } from '../state/context';
import styles from './Footer.module.css';

export function Footer() {
  const { state, today, actions, sync } = useAppState();
  const { enabled, user } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');

  const onImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const next = parseBackup(await file.text());
      const summary = `${next.topics.length} topics and ${next.entries.length} log entries`;
      const where = user ? 'in your account' : 'here';
      if (!window.confirm(`Replace everything ${where} with the backup (${summary})?`)) return;
      setStatus(user ? 'Importing…' : '');
      await actions.importState(next);
      setStatus(`Imported ${summary}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'That file could not be imported.');
    }
  };

  return (
    <footer className={styles.footer}>
      {user ? (
        <SyncLine status={sync} />
      ) : enabled ? (
        <p>
          Saved in this browser only. <a href={href('account')}>Sign in</a> to sync across devices.
        </p>
      ) : (
        <p>Your data is saved in this browser only. Export a backup now and then.</p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            downloadBackup(state, today);
            setStatus('Backup exported.');
          }}
        >
          Export backup
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => fileInput.current?.click()}>
          Import backup
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={onImport}
        />
      </div>
      <p className={styles.status} role="status">
        {status}
      </p>
    </footer>
  );
}

const SYNC_TEXT: Record<SyncStatus, string> = {
  saved: 'Synced to your account',
  saving: 'Saving…',
  offline: "Offline. Changes will sync when you're back.",
  error: "Some changes didn't save. Retrying…",
};

function SyncLine({ status = 'saved' }: { status: SyncStatus | undefined }) {
  const problem = status === 'offline' || status === 'error';
  return (
    <p className={styles.sync} data-status={status}>
      <span className={styles.dot} aria-hidden="true" />
      {SYNC_TEXT[status]}
      {/* Announce only problems, not every save. */}
      <span className="visually-hidden" role="status">
        {problem ? SYNC_TEXT[status] : ''}
      </span>
    </p>
  );
}
