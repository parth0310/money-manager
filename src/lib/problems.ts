/** What Supabase reports when a request fails. */
interface RequestError {
  name?: string;
  message: string;
  code?: string;
  status?: number;
}

export interface Problem {
  message: string;
  /** The session is no longer valid, so only a new sign-in helps. */
  signInAgain: boolean;
}

export const SIGN_IN_AGAIN = 'Please sign in again.';

export const OFFLINE =
  'You are offline. Connect to the internet, then try again.';

const SESSION_CODES = new Set([
  'bad_jwt',
  'no_authorization',
  'reauthentication_needed',
  'refresh_token_already_used',
  'refresh_token_not_found',
  'session_expired',
  'session_not_found',
  'user_not_found',
  // The same problem, reported by the database.
  'PGRST301',
  'PGRST303',
]);

const MESSAGES: Record<string, string> = {
  // The database refused a link to something that is gone.
  '23503':
    'This uses an account or category that no longer exists. Choose another one.',
  same_password: 'Choose a password that is different from the current one.',
  weak_password: 'Choose a longer or less common password.',
  over_request_rate_limit:
    'Too many attempts. Wait a few minutes, then try again.',
};

/** The server did not answer, so trying again later can help. */
export function neverArrived({
  name,
  message,
  status = 0,
}: RequestError): boolean {
  return (
    name === 'AuthRetryableFetchError' ||
    status >= 500 ||
    /failed to fetch|load failed|networkerror|fetch failed|timed out|timeout|aborted/i.test(
      message,
    )
  );
}

/** Turns a technical error into a sentence that says what to do. */
export function describeProblem(
  error: RequestError,
  isOnline = navigator.onLine,
): Problem {
  const { code = '' } = error;
  if (SESSION_CODES.has(code) || error.name === 'AuthSessionMissingError') {
    return { message: SIGN_IN_AGAIN, signInAgain: true };
  }
  let message = MESSAGES[code] ?? 'Something went wrong. Try again.';
  if (error.status === 429) message = MESSAGES.over_request_rate_limit ?? '';
  if (neverArrived(error)) {
    message = isOnline
      ? 'The server is not responding. Try again in a moment.'
      : OFFLINE;
  }
  return { message, signInAgain: false };
}

/**
 * Every rejected sign-in gets the same answer, so nobody can find out
 * which email addresses have an account.
 */
export function describeSignInProblem(
  error: RequestError,
  isOnline = navigator.onLine,
): string {
  const { status = 0 } = error;
  const isRejected = status >= 400 && status < 500 && status !== 429;
  return isRejected
    ? 'The email or password is wrong.'
    : describeProblem(error, isOnline).message;
}
