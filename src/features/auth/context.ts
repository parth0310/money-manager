import type { User } from '@supabase/supabase-js';
import { createContext, use } from 'react';
import type { DeviceCopy } from '../../data/deviceCopy';
import type { Problem } from '../../lib/problems';

export interface Auth {
  user: User;
  displayName: string;
  setDisplayName: (name: string) => void;
  /** Signs out here, or on every device. Returns a problem if it failed. */
  signOut: (
    scope: 'local' | 'global',
    notice?: string,
  ) => Promise<Problem | null>;
  /** What this device had saved when the app was opened. */
  copy: DeviceCopy | null;
}

export const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth needs an AuthGate around it');
  return auth;
}
