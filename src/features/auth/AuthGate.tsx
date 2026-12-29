import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ErrorState, LoadingState } from '../../components/states';
import { secondaryButton } from '../../components/styles';
import { describeProblem, SIGN_IN_AGAIN } from '../../lib/problems';
import { supabase } from '../../lib/supabase';
import { AuthContext, type Auth } from './context';
import { FirstSetup } from './FirstSetup';
import { SignInPage } from './SignInPage';

/**
 * Shows the app only to a signed-in user who has finished the first sign-in.
 * The address does not change meanwhile, so signing in again returns to the
 * same screen.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  // undefined means: still looking for a saved session.
  const [session, setSession] = useState<Session | null>();
  const [notice, setNotice] = useState('');
  const plannedNotice = useRef<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') {
        setNotice(plannedNotice.current ?? SIGN_IN_AGAIN);
      }
      setSession(next);
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  const signOut: Auth['signOut'] = async (scope, text = '') => {
    plannedNotice.current = text;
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
  | { status: 'loaded'; displayName: string | null };

function SignedIn(props: {
  user: Auth['user'];
  signOut: Auth['signOut'];
  children: ReactNode;
}) {
  const { user, signOut, children } = props;
  const [profile, setProfile] = useState<Profile>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const latestSignOut = useRef(signOut);

  useEffect(() => {
    latestSignOut.current = signOut;
  });

  useEffect(() => {
    let isCurrent = true;
    async function load() {
      const { data, error, status } = await supabase
        .from('settings')
        .select('display_name')
        .maybeSingle();
      if (!isCurrent) return;
      if (!error) {
        setProfile({
          status: 'loaded',
          displayName: data?.display_name ?? null,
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
      } else {
        setProfile({ status: 'error', message: problem.message });
      }
    }
    void load();
    return () => {
      isCurrent = false;
    };
  }, [attempt]);

  function setDisplayName(displayName: string) {
    setProfile({ status: 'loaded', displayName });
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

  const { displayName } = profile;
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
    <AuthContext value={{ user, displayName, setDisplayName, signOut }}>
      {children}
    </AuthContext>
  );
}
