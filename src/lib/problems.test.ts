import { describe, expect, test } from 'vitest';
import { describeProblem, describeSignInProblem } from './problems';

const unreachable = {
  name: 'AuthRetryableFetchError',
  message: 'Failed to fetch',
  status: 0,
};

describe('describeSignInProblem', () => {
  test('never reveals whether an email address has an account', () => {
    const answers = [
      'invalid_credentials',
      'email_not_confirmed',
      'user_banned',
      'user_not_found',
    ].map((code) =>
      describeSignInProblem({ code, status: 400, message: code }),
    );
    expect(new Set(answers)).toEqual(
      new Set(['The email or password is wrong.']),
    );
  });

  test('tells a bad connection apart from a wrong password', () => {
    expect(describeSignInProblem(unreachable, false)).toContain('offline');
    expect(describeSignInProblem(unreachable, true)).toContain(
      'server is not responding',
    );
    expect(
      describeSignInProblem({ message: 'Too many requests', status: 429 }),
    ).toContain('Too many attempts');
  });
});

describe('describeProblem', () => {
  test.each(['session_not_found', 'PGRST303', 'reauthentication_needed'])(
    '%s asks for a new sign-in',
    (code) => {
      expect(describeProblem({ code, message: '' }).signInAgain).toBe(true);
    },
  );

  test('a failed connection does not end the session', () => {
    const problem = describeProblem(
      { code: '', message: 'TypeError: Load failed' },
      false,
    );
    expect(problem.signInAgain).toBe(false);
    expect(problem.message).toContain('offline');
  });
});
