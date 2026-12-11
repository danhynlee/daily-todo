import type { Topic } from '../../domain/types';
import { topicStyle } from '../../lib/topicStyle';
import styles from './TopicList.module.css';

interface Props {
  topics: Topic[];
  counts: Map<string, number>;
  selectedId: string;
  onSelect(id: string): void;
}

export function TopicList({ topics, counts, selectedId, onSelect }: Props) {
  return (
    <nav aria-label="Topics">
      <ul className={styles.list}>
        {topics.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              className={styles.item}
              style={topicStyle(t.color)}
              aria-current={t.id === selectedId ? 'true' : undefined}
              data-archived={t.archived || undefined}
              onClick={() => onSelect(t.id)}
            >
              <span className="topic-dot" />
              <span className={styles.name}>{t.name}</span>
              <span className={styles.count}>{counts.get(t.id) ?? 0}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
