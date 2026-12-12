import { Clock } from '../../components/Clock';
import { previousPlannedDay, topicMap } from '../../domain/selectors';
import {
  addDays,
  formatMonthDay,
  formatRelative,
  formatWeekday,
  fromDateKey,
} from '../../lib/date';
import { topicStyle } from '../../lib/topicStyle';
import { useAppState } from '../../state/context';
import { AddGoal } from './AddGoal';
import { GoalItem } from './GoalItem';
import styles from './TodayView.module.css';

export function TodayView() {
  const { state, today, actions } = useAppState();
  const goals = state.days[today]?.goals ?? [];
  const topics = topicMap(state);
  const entries = new Map(state.entries.map((e) => [e.id, e]));
  const done = goals.filter((g) => g.done).length;
  const previous = goals.length === 0 ? previousPlannedDay(state, today) : undefined;

  return (
    <section className={styles.today} aria-labelledby="today-heading">
      <header className={styles.head}>
        <h1 id="today-heading" className={styles.weekday}>
          {formatWeekday(today)}
        </h1>
        <div className={styles.dateline}>
          <p className={styles.date}>
            {formatMonthDay(today)}, {fromDateKey(today).getFullYear()}
          </p>
          <Clock className={styles.clock} />
        </div>
      </header>

      {goals.length > 0 && (
        <div className={styles.progress}>
          <ol className={styles.bars} aria-hidden="true">
            {goals.map((g) => {
              const topic = topics.get(g.topicId);
              return (
                <li
                  key={g.id}
                  className={styles.bar}
                  data-done={g.done || undefined}
                  style={topic ? topicStyle(topic.color) : undefined}
                />
              );
            })}
          </ol>
          <p className={styles.count} aria-live="polite">
            {done === goals.length ? `All ${goals.length} done` : `${done} of ${goals.length} done`}
          </p>
        </div>
      )}

      <AddGoal />

      {goals.length > 0 ? (
        <ol className={styles.goals} aria-label="Today's goals, in priority order">
          {goals.map((goal, i) => {
            const topic = topics.get(goal.topicId);
            if (!topic) return null;
            return (
              <GoalItem
                key={goal.id}
                date={today}
                goal={goal}
                topic={topic}
                entry={goal.entryId ? entries.get(goal.entryId) : undefined}
                rank={i + 1}
                isFirst={i === 0}
                isLast={i === goals.length - 1}
              />
            );
          })}
        </ol>
      ) : (
        <div className={styles.empty}>
          <p>Nothing planned yet. Add a goal to start the day.</p>
          {previous && (
            <button
              type="button"
              className="btn"
              onClick={() => actions.copyGoals(previous, today)}
            >
              Plan the same goals as{' '}
              {previous === addDays(today, -1) ? 'yesterday' : formatRelative(previous, today)}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
