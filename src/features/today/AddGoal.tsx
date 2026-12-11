import { useState, type FormEvent } from 'react';
import { useAppState } from '../../state/context';
import { topicStyle } from '../../lib/topicStyle';
import styles from './AddGoal.module.css';

export function AddGoal() {
  const { state, today, actions } = useAppState();
  const [name, setName] = useState('');

  const planned = new Set(state.days[today]?.goals.map((g) => g.topicId));
  const suggestions = state.topics.filter((t) => !t.archived && !planned.has(t.id));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    actions.addGoal(today, name);
    setName('');
  };

  return (
    <div className={styles.wrap}>
      <form className={styles.form} onSubmit={submit}>
        <label htmlFor="add-goal" className="visually-hidden">
          Add a goal for today
        </label>
        <input
          id="add-goal"
          className={styles.input}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add a goal, like LeetCode or System design"
          autoComplete="off"
          maxLength={60}
        />
        <button type="submit" className="btn" disabled={!name.trim()}>
          Add
        </button>
      </form>
      {suggestions.length > 0 && (
        <ul className={styles.chips} aria-label="Add a recent topic">
          {suggestions.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className={styles.chip}
                style={topicStyle(t.color)}
                onClick={() => actions.addGoal(today, t.name)}
              >
                <span className="topic-dot" />
                {t.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
