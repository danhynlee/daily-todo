import { Footer } from './components/Footer';
import { Nav } from './components/Nav';
import { AccountView } from './features/account/AccountView';
import { GuestImport } from './features/account/GuestImport';
import { CalendarView } from './features/calendar/CalendarView';
import { LogView } from './features/log/LogView';
import { TodayView } from './features/today/TodayView';
import { useRoute } from './lib/route';
import { useAuth } from './state/auth';
import { useAppState } from './state/context';
import styles from './App.module.css';

export function App() {
  const { view, param } = useRoute();
  const { user } = useAuth();
  const { phase, retryLoad } = useAppState();

  return (
    <div className={styles.shell} data-view={view}>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <Nav current={view} />
      <main id="main" className={styles.main}>
        {view === 'account' ? (
          <AccountView />
        ) : phase === 'loading' ? (
          <p className={styles.notice}>Loading your data…</p>
        ) : phase === 'unreachable' || phase === 'refused' ? (
          <div className={styles.notice} role="alert">
            <p>
              {phase === 'unreachable'
                ? "Couldn't reach the server to load your data. Check your connection."
                : 'The server refused to load your data. This is a problem on our side, not with your connection.'}
            </p>
            <button type="button" className="btn" onClick={retryLoad}>
              Try again
            </button>
          </div>
        ) : (
          <>
            {user && <GuestImport />}
            {view === 'today' && <TodayView />}
            {view === 'calendar' && <CalendarView param={param} />}
            {view === 'log' && <LogView param={param} />}
          </>
        )}
      </main>
      {phase === 'ready' && <Footer />}
    </div>
  );
}

/** Shown while a saved sign-in is checked, before there's any data to show. */
export function AppShellLoading() {
  return (
    <div className={styles.shell}>
      <div />
      <main className={styles.main}>
        <p className={styles.notice}>Loading…</p>
      </main>
    </div>
  );
}
