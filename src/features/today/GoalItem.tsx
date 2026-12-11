import { useState } from 'react';
import { CommitText } from '../../components/CommitText';
import { Icon } from '../../components/Icon';
import { MessageForm } from '../../components/MessageForm';
import type { DateKey, Entry, Goal, Topic } from '../../domain/types';
import { topicStyle } from '../../lib/topicStyle';
import { useAppState } from '../../state/context';
import styles from './GoalItem.module.css';

interface Props {
  date: DateKey;
  goal: Goal;
  topic: Topic;
  entry: Entry | undefined;
  rank: number;
  isFirst: boolean;
  isLast: boolean;
}

export function GoalItem({ date, goal, topic, entry, rank, isFirst, isLast }: Props) {
  const { actions } = useAppState();
  const [mode, setMode] = useState<'view' | 'commit' | 'edit'>('view');
  const close = () => setMode('view');

  const undo = () => {
    if (window.confirm(`Undo "${topic.name}"? Its log entry will be deleted.`)) {
      actions.undoGoal(date, goal.id);
    }
  };

  return (
    <li className={styles.goal} style={topicStyle(topic.color)} data-done={goal.done || undefined}>
      <span className={styles.rank} aria-hidden="true">
        {rank}
      </span>

      {goal.done ? (
        <span className={styles.check} role="img" aria-label="Done">
          <Icon name="check" size={12} />
        </span>
      ) : (
        <button
          type="button"
          className={styles.check}
          aria-label={`Mark ${topic.name} done`}
          onClick={() => setMode('commit')}
        />
      )}

      <div className={styles.main}>
        <div className={styles.row}>
          <h3 className={styles.name}>{topic.name}</h3>
          {mode === 'view' && (
            <div className={styles.tools}>
              {goal.done ? (
                <>
                  <button type="button" className="btn btn-quiet" onClick={() => setMode('edit')}>
                    Edit
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={undo}>
                    Undo
                  </button>
                </>
              ) : (
                <>
                  <span className={styles.reveal}>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Move ${topic.name} up`}
                      disabled={isFirst}
                      onClick={() => actions.moveGoal(date, goal.id, -1)}
                    >
                      <Icon name="up" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Move ${topic.name} down`}
                      disabled={isLast}
                      onClick={() => actions.moveGoal(date, goal.id, 1)}
                    >
                      <Icon name="down" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove ${topic.name}`}
                      onClick={() => actions.removeGoal(date, goal.id)}
                    >
                      <Icon name="close" />
                    </button>
                  </span>
                  <button type="button" className="btn btn-quiet" onClick={() => setMode('commit')}>
                    Mark done
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {mode === 'view' && entry && <CommitText entry={entry} />}

        {mode === 'commit' && (
          <MessageForm
            label={`What did you do for ${topic.name}?`}
            submitLabel="Commit"
            onCancel={close}
            onSubmit={(message) => {
              actions.commitGoal(date, goal.id, message);
              close();
            }}
          />
        )}

        {mode === 'edit' && entry && (
          <MessageForm
            label={`Edit what you did for ${topic.name}`}
            submitLabel="Save"
            initialMessage={entry.message}
            onCancel={close}
            onSubmit={(message) => {
              actions.editEntry(entry.id, message);
              close();
            }}
          />
        )}
      </div>
    </li>
  );
}
