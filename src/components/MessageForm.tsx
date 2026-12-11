import { useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import styles from './MessageForm.module.css';

interface Props {
  label: string;
  submitLabel: string;
  initialMessage?: string;
  placeholder?: string;
  onSubmit(message: string): void;
  onCancel?(): void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** A commit-message box: the first line is the summary, Ctrl/⌘+Enter submits. */
export function MessageForm({
  label,
  submitLabel,
  initialMessage = '',
  placeholder = 'What did you do? The first line is the summary.',
  onSubmit,
  onCancel,
}: Props) {
  const [message, setMessage] = useState(initialMessage);
  const id = useId();
  const canSubmit = message.trim().length > 0;

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (canSubmit) onSubmit(message.trim());
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) submit();
    if (event.key === 'Escape' && onCancel) {
      event.preventDefault();
      onCancel();
    }
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <textarea
        id={id}
        className={`${styles.input} mono`}
        value={message}
        placeholder={placeholder}
        rows={3}
        autoFocus
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className={styles.bar}>
        <span className={styles.hint}>{isMac ? '⌘' : 'Ctrl'} + Enter</span>
        {onCancel && (
          <button type="button" className="btn btn-quiet" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
