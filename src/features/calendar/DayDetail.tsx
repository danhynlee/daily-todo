import { useState } from 'react';
import { CommitText } from '../../components/CommitText';
import { MessageForm } from '../../components/MessageForm';
import { topicMap } from '../../domain/selectors';
import type { DateKey } from '../../domain/types';
import { formatFull } from '../../lib/date';
import { href } from '../../lib/route';
import { topicStyle } from '../../lib/topicStyle';
import { useAppState } from '../../state/context';
import styles from './DayDetail.module.css';

export function DayDetail({ date }: { date: DateKey }) {
  const { state, today, actions } = useAppState();
  const [logging, setLogging] = useState(false);
  const goals = state.days[date]?.goals ?? [];
  const topics = topicMap(state);
  const entries = new Map(state.entries.map((e) => [e.id, e]));
  const doneTopics = new Set(goals.filter((g) => g.done).map((g) => g.topicId));
  const loggable = state.topics.filter((t) => !t.archived && !doneTopics.has(t.id));
  const [topicId, setTopicId] = useState(loggable[0]?.id ?? '');
  const selectedTopic = loggable.find((t) => t.id === topicId) ?? loggable[0];

  return (
    <section className={styles.detail} aria-labelledby="day-heading">
      <div className={styles.head}>
        <h2 id="day-heading" className={styles.title}>
          {formatFull(date)}
        </h2>
        {date === today && (
          <a className="btn btn-quiet" href={href('today')}>
            Open Today
          </a>
        )}
      </div>

      {goals.length === 0 ? (
        <p className={styles.empty}>Nothing logged on this day.</p>
      ) : (
        <ul className={styles.list}>
          {goals.map((g) => {
            const topic = topics.get(g.topicId);
            const entry = g.entryId ? entries.get(g.entryId) : undefined;
            if (!topic) return null;
            return (
              <li key={g.id} className={styles.item} style={topicStyle(topic.color)}>
                <span className={styles.marker} data-done={g.done || undefined} />
                <div className={styles.body}>
                  <a className={styles.topic} href={href('log', topic.id)}>
                    {topic.name}
                  </a>
                  {entry ? (
                    <CommitText entry={entry} />
                  ) : (
                    <p className={styles.notDone}>Not done</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {loggable.length > 0 &&
        (logging && selectedTopic ? (
          <div className={styles.logForm}>
            <label className={styles.field}>
              <span>Topic</span>
              <select value={selectedTopic.id} onChange={(e) => setTopicId(e.target.value)}>
                {loggable.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <MessageForm
              key={selectedTopic.id}
              label={`What did you do for ${selectedTopic.name}?`}
              submitLabel="Commit"
              onCancel={() => setLogging(false)}
              onSubmit={(message) => {
                actions.logEntry(date, selectedTopic.id, message);
                setLogging(false);
              }}
            />
          </div>
        ) : (
          <button type="button" className={`btn ${styles.addBtn}`} onClick={() => setLogging(true)}>
            Log work for this day
          </button>
        ))}
    </section>
  );
}
