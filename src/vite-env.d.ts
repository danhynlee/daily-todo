/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The Supabase project URL. Leave unset to run in guest mode only. */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's public (anon / publishable) key. Row-level security protects the data. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
