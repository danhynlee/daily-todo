import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * The Supabase client, or `null` when the app is built without a project
 * (tests, CI, forks): then it runs in guest mode only and sign-in is hidden.
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          // The code arrives as ?code=, which stays clear of the app's #/ routes.
          flowType: 'pkce',
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : null;

/** Google sign-in needs setting up in Supabase first, so its button is off until then. */
export const googleSignIn = import.meta.env.VITE_AUTH_GOOGLE === 'true';

/** Where sign-in links and OAuth send people back to: this app, on this origin. */
export const authRedirectUrl = () => new URL(import.meta.env.BASE_URL, window.location.origin).href;
