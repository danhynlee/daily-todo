import { href, type View } from '../lib/route';
import { useAuth } from '../state/auth';
import { Icon } from './Icon';
import styles from './Nav.module.css';

const LINKS: { view: View; label: string }[] = [
  { view: 'today', label: 'Today' },
  { view: 'calendar', label: 'Calendar' },
  { view: 'log', label: 'Log' },
];

export function Nav({ current }: { current: View }) {
  const { enabled, user } = useAuth();
  return (
    <header className={styles.bar}>
      <a className={styles.brand} href={href('today')}>
        <Mark />
        Daily Focus
      </a>
      <nav aria-label="Main">
        <ul className={styles.links}>
          {LINKS.map(({ view, label }) => (
            <li key={view}>
              <a
                className={styles.link}
                href={href(view)}
                aria-current={view === current ? 'page' : undefined}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
        {enabled && (
          <a
            className={styles.account}
            href={href('account')}
            aria-current={current === 'account' ? 'page' : undefined}
            aria-label={user ? `Account (${user.email ?? 'signed in'})` : 'Sign in'}
            title={user ? (user.email ?? 'Account') : 'Sign in to sync'}
            data-signed-in={user ? '' : undefined}
          >
            {user ? (user.email?.[0]?.toUpperCase() ?? '•') : <Icon name="user" size={15} />}
          </a>
        )}
      </nav>
    </header>
  );
}

/** Three commits on a rail. */
function Mark() {
  return (
    <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true" className={styles.mark}>
      <path d="M7 2v14" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="7" cy="3" r="2.5" fill="currentColor" />
      <circle cx="7" cy="9" r="2.5" fill="currentColor" />
      <circle cx="7" cy="15" r="2.5" fill="var(--bg)" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
