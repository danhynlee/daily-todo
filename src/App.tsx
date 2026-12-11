import { Footer } from './components/Footer';
import { Nav } from './components/Nav';
import { CalendarView } from './features/calendar/CalendarView';
import { LogView } from './features/log/LogView';
import { TodayView } from './features/today/TodayView';
import { useRoute } from './lib/route';
import styles from './App.module.css';

export function App() {
  const { view, param } = useRoute();

  return (
    <div className={styles.shell} data-view={view}>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <Nav current={view} />
      <main id="main" className={styles.main}>
        {view === 'today' && <TodayView />}
        {view === 'calendar' && <CalendarView param={param} />}
        {view === 'log' && <LogView param={param} />}
      </main>
      <Footer />
    </div>
  );
}
