import { CommitText } from '../../components/CommitText';
import type { Entry, Topic } from '../../domain/types';
import { formatMonth, formatRelative, monthOf } from '../../lib/date';
import { shortId } from '../../lib/id';
import { href } from '../../lib/route';
import { topicStyle } from '../../lib/topicStyle';
import { useAppState } from '../../state/context';
import styles from './CommitGraph.module.css';

interface MonthGroup {
  label: string;
  entries: Entry[];
}

function groupByMonth(entries: Entry[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const e of entries) {
    const label = formatMonth(monthOf(e.date));
    const last = groups.at(-1);
    if (last?.label === label) last.entries.push(e);
    else groups.push({ label, entries: [e] });
  }
  return groups;
}

/** A topic's history drawn like `git log --graph`: one rail, one node per commit. */
export function CommitGraph({ topic, entries }: { topic: Topic; entries: Entry[] }) {
  const { today } = useAppState();

  if (entries.length === 0) {
    return (
      <p className={styles.empty}>
        Nothing here yet. Mark {topic.name} done on <a href={href('today')}>Today</a> to write the
        first entry.
      </p>
    );
  }

  return (
    <div className={styles.graph} style={topicStyle(topic.color)}>
      {groupByMonth(entries).map((group) => (
        <section key={group.label} className={styles.month} aria-label={group.label}>
          <h3 className={styles.monthLabel}>{group.label}</h3>
          <ol className={styles.commits}>
            {group.entries.map((e) => (
              <li key={e.id} className={styles.commit}>
                <span className={styles.node} aria-hidden="true" />
                <div className={styles.content}>
                  <p className={styles.meta}>
                    <span className="mono">{shortId(e.id)}</span>
                    <a href={href('calendar', e.date)}>
                      <time dateTime={e.date}>{formatRelative(e.date, today)}</time>
                    </a>
                  </p>
                  <CommitText entry={e} showHash={false} />
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
