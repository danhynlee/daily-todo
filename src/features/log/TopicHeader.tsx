import { useState, type FormEvent } from 'react';
import { TOPIC_COLORS, type Entry, type Topic } from '../../domain/types';
import { formatShort } from '../../lib/date';
import { topicStyle } from '../../lib/topicStyle';
import { useAppState } from '../../state/context';
import styles from './TopicHeader.module.css';

export function TopicHeader({ topic, entries }: { topic: Topic; entries: Entry[] }) {
  const { actions } = useAppState();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(topic.name);
  const first = entries.at(-1);

  const saveName = (event: FormEvent) => {
    event.preventDefault();
    actions.renameTopic(topic.id, name);
    setRenaming(false);
  };

  return (
    <header className={styles.header} style={topicStyle(topic.color)}>
      {renaming ? (
        <form className={styles.renameForm} onSubmit={saveName}>
          <label htmlFor="topic-name" className="visually-hidden">
            Topic name
          </label>
          <input
            id="topic-name"
            className={styles.renameInput}
            value={name}
            maxLength={60}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setName(topic.name);
                setRenaming(false);
              }
            }}
          />
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
            Save
          </button>
        </form>
      ) : (
        <h2 className={styles.name}>{topic.name}</h2>
      )}

      <p className={styles.meta}>
        {entries.length === 0
          ? 'No commits yet.'
          : `${entries.length} commit${entries.length === 1 ? '' : 's'} since ${formatShort(first!.date)}.`}
        {topic.archived && ' Archived.'}
      </p>

      <div className={styles.controls}>
        <div className={styles.swatches} role="radiogroup" aria-label="Topic color">
          {TOPIC_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={c === topic.color}
              aria-label={c}
              className={styles.swatch}
              style={topicStyle(c)}
              onClick={() => actions.setTopicColor(topic.id, c)}
            />
          ))}
        </div>
        {!renaming && (
          <button type="button" className="btn btn-quiet" onClick={() => setRenaming(true)}>
            Rename
          </button>
        )}
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => actions.setTopicArchived(topic.id, !topic.archived)}
        >
          {topic.archived ? 'Restore' : 'Archive'}
        </button>
      </div>
    </header>
  );
}
