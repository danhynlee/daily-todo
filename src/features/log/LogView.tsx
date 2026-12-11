import { entriesForTopic, entryCounts } from '../../domain/selectors';
import type { Topic } from '../../domain/types';
import { href, replaceRoute } from '../../lib/route';
import { useAppState } from '../../state/context';
import { CommitGraph } from './CommitGraph';
import styles from './LogView.module.css';
import { TopicHeader } from './TopicHeader';
import { TopicList } from './TopicList';

export function LogView({ param }: { param: string | undefined }) {
  const { state } = useAppState();
  const counts = entryCounts(state);

  if (state.topics.length === 0) {
    return (
      <section className={styles.empty}>
        <h1 className={styles.title}>Log</h1>
        <p>
          No topics yet. <a href={href('today')}>Add a goal on Today</a> and commit it to start a
          log.
        </p>
      </section>
    );
  }

  // Most-used topics first, archived ones last.
  const sorted = [...state.topics].sort(
    (a, b) =>
      Number(!!a.archived) - Number(!!b.archived) ||
      (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) ||
      a.createdAt - b.createdAt,
  );
  const selected: Topic = sorted.find((t) => t.id === param) ?? sorted[0]!;
  const entries = entriesForTopic(state, selected.id);

  return (
    <section className={styles.log} aria-labelledby="log-heading">
      <h1 id="log-heading" className="visually-hidden">
        Log
      </h1>
      <TopicList
        topics={sorted}
        counts={counts}
        selectedId={selected.id}
        onSelect={(id) => replaceRoute('log', id)}
      />
      <div className={styles.main}>
        <TopicHeader key={selected.id} topic={selected} entries={entries} />
        <CommitGraph topic={selected} entries={entries} />
      </div>
    </section>
  );
}
