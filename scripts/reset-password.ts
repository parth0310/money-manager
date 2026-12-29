// Gives a user a new temporary password. See docs/reset-a-password.md.
// Run it with: npm run reset-password
import { randomInt } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL } from '../src/config.ts';

// Without characters that look alike, such as 0 and O.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createTemporaryPassword(): string {
  return Array.from({ length: 16 }, () =>
    ALPHABET.charAt(randomInt(ALPHABET.length)),
  ).join('');
}

/**
 * Sets a temporary password and signs the user out on all devices. The app
 * then asks for a new password at the next sign-in. No data is changed.
 */
export async function resetPassword(
  url: string,
  secretKey: string,
  email: string,
): Promise<string> {
  const { auth } = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const wanted = email.trim().toLowerCase();
  const user = data.users.find((item) => item.email === wanted);
  if (!user) throw new Error('There is no user with this email address.');

  const password = createTemporaryPassword();
  const { error: updateError } = await auth.admin.updateUserById(user.id, {
    password,
    user_metadata: { password_set: false },
  });
  if (updateError) throw updateError;
  return password;
}

async function ask(question: string, isHidden = false): Promise<string> {
  process.stdout.write(question);
  const output = new Writable({
    write(chunk: Buffer, _encoding, done) {
      if (!isHidden) process.stdout.write(chunk);
      done();
    },
  });
  const reader = createInterface({
    input: process.stdin,
    output,
    terminal: true,
  });
  const answer = await reader.question('');
  reader.close();
  if (isHidden) process.stdout.write('\n');
  return answer.trim();
}

// Not when a test imports this file. import.meta.main is wrong in Node 24.2.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const email = await ask('Email of the user: ');
    const key = await ask('Secret key (stays hidden while you paste): ', true);
    if (!key.startsWith('sb_secret_')) {
      throw new Error('The secret key starts with sb_secret_.');
    }
    const password = await resetPassword(SUPABASE_URL, key, email);
    console.log(`\nTemporary password: ${password}`);
    console.log('It is shown only once. Give it to the person privately.');
  } catch (error) {
    console.error(`\n${error instanceof Error ? error.message : 'Failed'}`);
    process.exitCode = 1;
  }
}
