import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ErrorState, LoadingState } from '../../components/states';
import { secondaryButton } from '../../components/styles';
import {
  readDeviceCopy,
  removeDeviceCopy,
  type DeviceCopy,
} from '../../data/deviceCopy';
import { describeProblem, SIGN_IN_AGAIN } from '../../lib/problems';
import { forgetPush } from '../../lib/push';
import { SESSION_KEY, supabase } from '../../lib/supabase';
import { AuthContext, type Auth } from './context';
import { FirstSetup } from './FirstSetup';
import { SignInPage } from './SignInPage';

/** The session saved on this device, so the app can open without waiting. */
function readSavedSession(): Session | undefined {
  try {
    const saved = JSON.parse(
      localStorage.getItem(SESSION_KEY) ?? 'null',
    ) as Partial<Session> | null;
    return saved?.refresh_token && saved.user?.id
      ? (saved as Session)
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Shows the app only to a signed-in user who has finished the first sign-in.
 * The address does not change meanwhile, so signing in again returns to the
 * same screen.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  // undefined means: still looking for a saved session.
  const [session, setSession] = useState<Session | null | undefined>(
    readSavedSession,
  );
  const [notice, setNotice] = useState('');
  const plannedNotice = useRef<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') {
        setNotice(plannedNotice.current ?? SIGN_IN_AGAIN);
        void removeDeviceCopy();
        void forgetPush();
      }
      // Without internet an expired session cannot be renewed, but it is
      // still saved. The user stays signed in and can read the device's copy.
      if (event === 'INITIAL_SESSION' && !next && readSavedSession()) return;
      setSession(next);
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  const signOut: Auth['signOut'] = async (scope, text = '') => {
    plannedNotice.current = text;
    if (scope === 'local') {
      await removeDeviceCopy();
      // Otherwise the library first tries for a long time to renew a session.
      if (!navigator.onLine) localStorage.removeItem(SESSION_KEY);
    }
    const { error } = await supabase.auth.signOut({ scope });
    plannedNotice.current = null;
    if (error && scope === 'global') return describeProblem(error);
    // An ended session keeps the address. A chosen sign-out starts fresh.
    if (text !== SIGN_IN_AGAIN) void navigate('/', { replace: true });
    return null;
  };

  if (session === undefined) {
    return (
      <div className="mx-auto max-w-xl p-4">
        <LoadingState />
      </div>
    );
  }
  if (session === null) return <SignInPage notice={notice} />;
  // The key drops everything held in memory when another user signs in.
  return (
    <SignedIn key={session.user.id} user={session.user} signOut={signOut}>
      {children}
    </SignedIn>
  );
}

type Profile =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; displayName: string | null; copy: DeviceCopy | null };

function SignedIn(props: {
  user: Auth['user'];
  signOut: Auth['signOut'];
  children: ReactNode;
}) {
  const { user, signOut, children } = props;
  const [profile, setProfile] = useState<Profile>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const latestSignOut = useRef(signOut);
  const userId = user.id;

  useEffect(() => {
    latestSignOut.current = signOut;
  });

  useEffect(() => {
    let isCurrent = true;
    const isOutdated = () => !isCurrent;
    async function load() {
      const request = supabase
        .from('settings')
        .select('display_name')
        .maybeSingle()
        .then((answer) => answer);
      // The copy on this device opens the app at once, even without internet.
      const copy = await readDeviceCopy(userId);
      if (isOutdated()) return;
      if (copy) {
        setProfile({ status: 'loaded', displayName: copy.displayName, copy });
      }
      const { data, error, status } = await request;
      if (isOutdated()) return;
      if (!error) {
        setProfile({
          status: 'loaded',
          displayName: data?.display_name ?? null,
          copy,
        });
        return;
      }
      const problem = describeProblem({
        code: error.code,
        message: error.message,
        status,
      });
      if (problem.signInAgain) {
        await latestSignOut.current('local', SIGN_IN_AGAIN);
      } else if (!copy) {
        setProfile({ status: 'error', message: problem.message });
      }
    }
    void load();
    return () => {
      isCurrent = false;
    };
  }, [attempt, userId]);

  function setDisplayName(displayName: string) {
    setProfile((current) => ({
      status: 'loaded',
      displayName,
      copy: current.status === 'loaded' ? current.copy : null,
    }));
  }

  if (profile.status !== 'loaded') {
    return (
      <main className="mx-auto max-w-xl space-y-4 p-4 pt-[calc(1rem+env(safe-area-inset-top))]">
        {profile.status === 'loading' ? (
          <LoadingState />
        ) : (
          <>
            <ErrorState
              title="Your account could not be loaded"
              text={profile.message}
              onRetry={() => {
                setProfile({ status: 'loading' });
                setAttempt((count) => count + 1);
              }}
            />
            <button
              type="button"
              className={`${secondaryButton} w-full`}
              onClick={() => {
                void signOut('local');
              }}
            >
              Sign out
            </button>
          </>
        )}
      </main>
    );
  }

  const { displayName, copy } = profile;
  // Also false after the owner has reset the password.
  const hasOwnPassword = user.user_metadata.password_set === true;
  if (displayName === null || !hasOwnPassword) {
    return (
      <FirstSetup
        email={user.email ?? ''}
        needsName={displayName === null}
        needsPassword={!hasOwnPassword}
        signOut={signOut}
        onNamed={setDisplayName}
      />
    );
  }
  return (
    <AuthContext value={{ user, displayName, setDisplayName, signOut, copy }}>
      {children}
    </AuthContext>
  );
}
