import type { SupabaseClient } from '@supabase/supabase-js';
import { useMemo, useState, type ReactNode } from 'react';
import { LocalStorageAdapter } from '../lib/storage';
import { supabase as defaultClient } from '../sync/supabase';
import { SupabaseAdapter } from '../sync/supabaseAdapter';
import { AppStateProvider } from './AppStateProvider';
import { useAuth } from './auth';

/**
 * Picks where the data lives: this browser for guests, the account once signed in.
 * Switching accounts starts a fresh state, so nothing carries over between them.
 */
export function DataProvider({
  children,
  client = defaultClient,
  fallback,
}: {
  children: ReactNode;
  client?: SupabaseClient | null;
  /** Shown while a saved sign-in is being checked. */
  fallback?: ReactNode;
}) {
  const { ready, user } = useAuth();
  const userId = user?.id;
  const [guest] = useState(() => new LocalStorageAdapter());
  // Construction has no side effects; the provider connects it while it's in use.
  const account = useMemo(
    () => (client && userId ? new SupabaseAdapter(client) : undefined),
    [client, userId],
  );

  if (!ready) return fallback;
  return (
    <AppStateProvider key={userId ?? 'guest'} storage={account ?? guest}>
      {children}
    </AppStateProvider>
  );
}
