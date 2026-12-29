import { createClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config';
import type { Database } from './database.types';

export const SESSION_KEY = 'pfennig-session';

/** Keeps the user signed in on this device and renews the session itself. */
export const supabase = createClient<Database>(
  import.meta.env.VITE_SUPABASE_URL || SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  { auth: { storageKey: SESSION_KEY, detectSessionInUrl: false } },
);
