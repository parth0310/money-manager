import { describeSignInProblem } from '../../lib/problems';
import { supabase } from '../../lib/supabase';

/**
 * Signs in again with the current password. This proves who is holding the
 * device, and the server asks for it before sensitive changes.
 * Returns a message if the password was not accepted.
 */
export async function confirmPassword(
  email: string,
  password: string,
): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return null;
  return error.code === 'invalid_credentials'
    ? 'The current password is wrong.'
    : describeSignInProblem(error);
}
