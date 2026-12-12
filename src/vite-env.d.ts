/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The Supabase project URL. Leave unset to run in guest mode only. */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's public (anon / publishable) key. Row-level security protects the data. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Set to "true" once the Google provider is set up in Supabase, to show its button. */
  readonly VITE_AUTH_GOOGLE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
