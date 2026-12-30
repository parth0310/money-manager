import { createClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config';
import type { Database } from './database.types';
import { SESSION_KEY } from './sessionKey';

/** Long enough for a slow connection, short enough to notice a dead one. */
const TIMEOUT_MS = 15_000;

export { SESSION_KEY };

/** Keeps the user signed in on this device and renews the session itself. */
export const supabase = createClient<Database>(
  import.meta.env.VITE_SUPABASE_URL || SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: { storageKey: SESSION_KEY, detectSessionInUrl: false },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          signal: init?.signal ?? AbortSignal.timeout(TIMEOUT_MS),
        }),
    },
  },
);
