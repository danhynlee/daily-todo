import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { commitsInMonth, currentStreak, topicMap } from '../../domain/selectors';
import type { DateKey } from '../../domain/types';
import {
  addMonths,
  formatFull,
  formatMonth,
  fromDateKey,
  isDateKey,
  monthGrid,
  monthOf,
  type Month,
} from '../../lib/date';
import { replaceRoute } from '../../lib/route';
import { topicStyle } from '../../lib/topicStyle';
import { useAppState } from '../../state/context';
import styles from './CalendarView.module.css';
import { DayDetail } from './DayDetail';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function CalendarView({ param }: { param: string | undefined }) {
  const { state, today } = useAppState();
  const selected: DateKey = param && isDateKey(param) && param <= today ? param : today;
  const [month, setMonth] = useState<Month>(() => monthOf(selected));
  const topics = topicMap(state);
  const entries = new Map(state.entries.map((e) => [e.id, e]));
  const streak = currentStreak(state, today);
  const monthCommits = commitsInMonth(state, month);
  const thisMonth = monthOf(today);
  const atCurrentMonth = month.year === thisMonth.year && month.month === thisMonth.month;

  const select = (date: DateKey) => replaceRoute('calendar', date === today ? undefined : date);
  const goToToday = () => {
    setMonth(thisMonth);
    select(today);
  };

  return (
    <section className={styles.calendar} aria-labelledby="calendar-heading">
      <header className={styles.head}>
        <div className={styles.titleRow}>
          <h1 id="calendar-heading" className={styles.title} aria-live="polite">
            {formatMonth(month)}
          </h1>
          <div className={styles.nav}>
            <button
              type="button"
              className="icon-btn"
              aria-label="Previous month"
              onClick={() => setMonth((m) => addMonths(m, -1))}
            >
              <Icon name="left" />
            </button>
            <button type="button" className="btn btn-quiet" onClick={goToToday}>
              Today
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Next month"
              disabled={atCurrentMonth}
              onClick={() => setMonth((m) => addMonths(m, 1))}
            >
              <Icon name="right" />
            </button>
          </div>
        </div>
        <p className={styles.stats}>
          {streak > 0 ? `${streak}-day streak.` : 'No streak yet.'} {plural(monthCommits, 'commit')}{' '}
          in{' '}
          {new Intl.DateTimeFormat(undefined, { month: 'long' }).format(
            new Date(month.year, month.month, 1),
          )}
          .
        </p>
      </header>

      <div className={styles.grid} role="group" aria-label={formatMonth(month)}>
        {WEEKDAYS.map((d) => (
          <span key={d} className={styles.weekday} aria-hidden="true">
            {d}
          </span>
        ))}
        {monthGrid(month)
          .flat()
          .map((date, i) => {
            if (!date) return <span key={`pad-${i}`} className={styles.pad} />;
            const goals = state.days[date]?.goals ?? [];
            const done = goals.filter((g) => g.done);
            const future = date > today;
            const label = [
              formatFull(date),
              done.length ? plural(done.length, 'commit') : null,
              goals.length > done.length && !future
                ? `${goals.length - done.length} not done`
                : null,
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <button
                key={date}
                type="button"
                className={styles.day}
                data-today={date === today || undefined}
                data-selected={date === selected || undefined}
                disabled={future}
                aria-label={label}
                aria-pressed={date === selected}
                onClick={() => select(date)}
              >
                <span className={styles.num}>{fromDateKey(date).getDate()}</span>
                <span className={styles.dots}>
                  {goals.map((g) => {
                    const topic = topics.get(g.topicId);
                    const entry = g.entryId ? entries.get(g.entryId) : undefined;
                    if (!topic) return null;
                    return (
                      <span
                        key={g.id}
                        className={styles.dot}
                        data-done={(g.done && !!entry) || undefined}
                        style={topicStyle(topic.color)}
                      />
                    );
                  })}
                </span>
              </button>
            );
          })}
      </div>

      <DayDetail key={selected} date={selected} />
    </section>
  );
}
