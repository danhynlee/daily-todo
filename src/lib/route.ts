import { useEffect, useState } from 'react';

export type View = 'today' | 'calendar' | 'log' | 'account';

export interface Route {
  view: View;
  /** e.g. a date on the calendar, or a topic id in the log. */
  param?: string;
}

const VIEWS: readonly View[] = ['today', 'calendar', 'log', 'account'];

export function parseHash(hash: string): Route {
  const [view, param] = hash.replace(/^#\/?/, '').split('/');
  const known = VIEWS.find((v) => v === view);
  if (!known) return { view: 'today' };
  return param ? { view: known, param: decodeURIComponent(param) } : { view: known };
}

export const href = (view: View, param?: string) =>
  `#/${view}${param ? `/${encodeURIComponent(param)}` : ''}`;

/** Hash-based routing, which works on GitHub Pages without server rewrites. */
export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/** Updates the URL without adding a history entry for every small selection. */
export function replaceRoute(view: View, param?: string) {
  window.history.replaceState(null, '', href(view, param));
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
