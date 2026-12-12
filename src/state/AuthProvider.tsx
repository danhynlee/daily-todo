import type { SupabaseClient, User } from '@supabase/supabase-js';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { authRedirectUrl, supabase as defaultClient } from '../sync/supabase';
import { AuthContext, guestOnly, type AuthUser, type AuthValue } from './auth';

const toUser = (u: User | null | undefined): AuthUser | null =>
  u ? { id: u.id, ...(u.email ? { email: u.email } : {}) } : null;

/** Reads and then removes the sign-in redirect's query parameters, keeping the #/ route. */
function takeRedirectError(): string | undefined {
  const url = new URL(window.location.href);
  const error = url.searchParams.get('error_description') ?? url.searchParams.get('error');
  const keys = ['code', 'error', 'error_code', 'error_description'];
  if (!keys.some((k) => url.searchParams.has(k))) return undefined;
  for (const k of keys) url.searchParams.delete(k);
  window.history.replaceState(window.history.state, '', url.href);
  return error ?? undefined;
}

export function AuthProvider({
  children,
  client = defaultClient,
}: {
  children: ReactNode;
  client?: SupabaseClient | null;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(!client);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!client) return;
    let active = true;
    // getSession waits for a ?code= from a sign-in link to be exchanged first.
    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      const redirectError = takeRedirectError();
      if (redirectError ?? sessionError) setError(redirectError ?? sessionError?.message);
      setUser(toUser(data.session?.user));
      setReady(true);
    });
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      // Keep the same object while the user is unchanged, so token refreshes don't reload data.
      const next = toUser(session?.user);
      setUser((current) =>
        current?.id === next?.id && current?.email === next?.email ? current : next,
      );
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  const value = useMemo<AuthValue>(() => {
    if (!client) return guestOnly;
    return {
      enabled: true,
      ready,
      user,
      ...(error ? { error } : {}),
      async signInWithEmail(email) {
        const { error } = await client.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: authRedirectUrl() },
        });
        if (error) throw error;
      },
      async signInWithGoogle() {
        const { error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: authRedirectUrl() },
        });
        if (error) throw error;
      },
      async signOut() {
        setError(undefined);
        const { error } = await client.auth.signOut();
        if (error) throw error;
      },
    };
  }, [client, ready, user, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
