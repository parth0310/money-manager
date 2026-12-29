// Runs on GitHub against a real, empty Supabase server that is thrown away
// afterwards. It proves what the pretend server in src/test only assumes.
import { createClient } from '@supabase/supabase-js';
import { beforeAll, expect, test } from 'vitest';
import { resetPassword } from '../../scripts/reset-password';
import type { Database } from '../../src/lib/database.types';

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing`);
  return value;
}

const url = setting('API_URL');
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) {
  throw new Error('These tests may only run against a local server');
}
const secretKey = setting('SECRET_KEY');
const ANNA = { email: 'anna@example.com', password: 'temporary-anna-1' };
const BEN = { email: 'ben@example.com', password: 'temporary-ben-1' };

function newDevice(key = setting('PUBLISHABLE_KEY')) {
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signIn(user: typeof ANNA) {
  const device = newDevice();
  const { data, error } = await device.auth.signInWithPassword(user);
  if (error) throw error;
  return { device, user: data.user };
}

beforeAll(async () => {
  const { auth } = newDevice(secretKey);
  for (const user of [ANNA, BEN]) {
    const { error } = await auth.admin.createUser({
      ...user,
      email_confirm: true,
    });
    if (error) throw error;
  }
});

test('nobody can sign up without an invitation', async () => {
  const { error } = await newDevice().auth.signUp({
    email: 'stranger@example.com',
    password: 'invented-password-1',
  });
  expect(error?.code).toBe('signup_disabled');
});

test('a wrong email and a wrong password look the same', async () => {
  const { auth } = newDevice();
  const wrongPassword = await auth.signInWithPassword({
    ...ANNA,
    password: 'wrong-password',
  });
  const wrongEmail = await auth.signInWithPassword({
    ...ANNA,
    email: 'nobody@example.com',
  });
  expect(wrongPassword.error?.code).toBe('invalid_credentials');
  expect(wrongEmail.error?.code).toBe('invalid_credentials');
});

test('the first sign-in sets a new password and starter data', async () => {
  const { device } = await signIn(ANNA);
  const same = await device.auth.updateUser({ password: ANNA.password });
  expect(same.error?.code).toBe('same_password');

  ANNA.password = 'annas-own-password';
  const { data, error } = await device.auth.updateUser({
    password: ANNA.password,
    data: { password_set: true },
  });
  expect(error).toBeNull();
  expect(data.user?.user_metadata.password_set).toBe(true);
  const setUp = await device.rpc('set_up_user', { display_name: 'Anna' });
  expect(setUp.error).toBeNull();
  const { data: accounts } = await device.from('accounts').select('name');
  expect(accounts).toHaveLength(3);
});

test('two signed-in users see only their own data', async () => {
  const ben = await signIn(BEN);
  const setUp = await ben.device.rpc('set_up_user', { display_name: 'Ben' });
  expect(setUp.error).toBeNull();
  const anna = await signIn(ANNA);

  for (const { device, user } of [anna, ben]) {
    for (const table of ['accounts', 'categories', 'settings'] as const) {
      const { data } = await device.from(table).select('user_id');
      expect(new Set(data?.map((row) => row.user_id))).toEqual(
        new Set([user.id]),
      );
    }
  }
  const { data: changed } = await ben.device
    .from('accounts')
    .update({ name: 'Taken' })
    .eq('user_id', anna.user.id)
    .select();
  expect(changed).toEqual([]);
});

test('changing the password signs out the other devices', async () => {
  const other = await signIn(ANNA);
  const { device } = await signIn(ANNA);
  const current = ANNA.password;
  ANNA.password = 'annas-second-password';
  const { error } = await device.auth.updateUser({
    password: ANNA.password,
    current_password: current,
  });
  expect(error).toBeNull();
  expect((await other.device.auth.refreshSession()).error).not.toBeNull();
  expect((await device.auth.refreshSession()).error).toBeNull();
});

test('signing out everywhere ends every session', async () => {
  const other = await signIn(ANNA);
  const { device } = await signIn(ANNA);
  expect((await device.auth.signOut({ scope: 'global' })).error).toBeNull();
  expect((await other.device.auth.refreshSession()).error).not.toBeNull();
});

test('the owner can reset a password without losing data', async () => {
  const { device } = await signIn(ANNA);
  const old = { ...ANNA };
  ANNA.password = await resetPassword(url, secretKey, 'Anna@example.com');

  await expect(signIn(old)).rejects.toThrow();
  expect((await device.auth.refreshSession()).error).not.toBeNull();
  const again = await signIn(ANNA);
  expect(again.user.user_metadata.password_set).toBe(false);
  const { data } = await again.device.from('settings').select('display_name');
  expect(data).toEqual([{ display_name: 'Anna' }]);
});

test('a user can delete only their own account', async () => {
  const { device } = await signIn(ANNA);
  expect((await device.rpc('delete_my_user')).error).toBeNull();
  await expect(signIn(ANNA)).rejects.toThrow();

  const ben = await signIn(BEN);
  const { data } = await ben.device.from('accounts').select('name');
  expect(data).toHaveLength(3);
});
