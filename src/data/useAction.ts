import { useState } from 'react';
import { useToast } from '../components/Toast';
import { useAuth } from '../features/auth/context';
import { useIsReadOnly } from '../lib/online';
import { describeProblem, OFFLINE, SIGN_IN_AGAIN } from '../lib/problems';
import { RequestFailed } from './book';

/** Runs a change and explains what to do if it fails. */
export function useAction() {
  const { signOut } = useAuth();
  const showToast = useToast();
  const isReadOnly = useIsReadOnly();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState('');

  /** Returns a message, or nothing if it worked. */
  async function attempt(
    action: () => Promise<void>,
    messages: Record<string, string> = {},
  ): Promise<string | undefined> {
    if (!navigator.onLine) return OFFLINE;
    try {
      await action();
      return undefined;
    } catch (error) {
      const failed = error instanceof Error ? error : new Error('Unknown');
      const { message, signInAgain } = describeProblem(failed);
      if (signInAgain) await signOut('local', SIGN_IN_AGAIN);
      const code = failed instanceof RequestFailed ? failed.code : '';
      return messages[code] ?? message;
    }
  }

  return {
    isBusy,
    /** Changes are switched off while saving and without internet. */
    isBlocked: isBusy || isReadOnly,
    /** What went wrong, to be shown next to the button. */
    problem,
    /** For forms. Returns true if it worked. */
    run: async (
      action: () => Promise<void>,
      messages?: Record<string, string>,
    ): Promise<boolean> => {
      setIsBusy(true);
      setProblem('');
      const failed = await attempt(action, messages);
      setProblem(failed ?? '');
      setIsBusy(false);
      return failed === undefined;
    },
    /** For small changes without a form. A failure appears as a message. */
    runQuietly: (action: () => Promise<void>) => {
      void attempt(action).then((failed) => {
        if (failed) showToast(failed);
      });
    },
  };
}

/** The text of a save button before, during and after a failed attempt. */
export function submitLabel(label: string, isBusy: boolean, problem: string) {
  if (isBusy) return 'Saving…';
  return problem ? 'Retry' : label;
}
