import { bodyOf, subjectOf } from '../domain/selectors';
import type { Entry } from '../domain/types';
import { shortId } from '../lib/id';
import styles from './CommitText.module.css';

/** A commit message as `a91f2c4  Summary`, with the body below. */
export function CommitText({ entry, showHash = true }: { entry: Entry; showHash?: boolean }) {
  const body = bodyOf(entry.message);
  return (
    <div className={`${styles.commit} mono`} data-hash={showHash || undefined}>
      <p className={styles.line}>
        {showHash && <span className={styles.hash}>{shortId(entry.id)}</span>}
        <span className={styles.subject}>{subjectOf(entry.message)}</span>
      </p>
      {body && <p className={styles.body}>{body}</p>}
    </div>
  );
}
