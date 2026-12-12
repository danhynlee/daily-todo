import { formatTime } from '../lib/date';
import { useNow } from '../lib/useNow';
import styles from './Clock.module.css';

/** A live clock in the user's locale (12- or 24-hour, as their system prefers). */
export function Clock({ className }: { className?: string }) {
  const now = useNow();
  return (
    <time
      className={className ? `${styles.clock} ${className}` : styles.clock}
      dateTime={now.toISOString()}
    >
      {formatTime(now)}
    </time>
  );
}
