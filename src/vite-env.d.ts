interface ImportMetaEnv {
  /** Set only by tests, so they never reach the real project. */
  readonly VITE_SUPABASE_URL?: string;
}
