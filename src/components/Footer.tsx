import { useRef, useState, type ChangeEvent } from 'react';
import { downloadBackup, parseBackup } from '../lib/backup';
import { useAppState } from '../state/context';
import styles from './Footer.module.css';

export function Footer() {
  const { state, today, actions } = useAppState();
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');

  const onImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const next = parseBackup(await file.text());
      const summary = `${next.topics.length} topics and ${next.entries.length} log entries`;
      if (!window.confirm(`Replace everything here with the backup (${summary})?`)) return;
      actions.replaceState(next);
      setStatus(`Imported ${summary}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'That file could not be imported.');
    }
  };

  return (
    <footer className={styles.footer}>
      <p>Your data is saved in this browser only. Export a backup now and then.</p>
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
