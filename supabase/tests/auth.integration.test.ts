// Runs on GitHub against a real, empty Supabase server that is thrown away
// afterwards. It proves what the pretend server in src/test only assumes.
import { createClient } from '@supabase/supabase-js';
import { QueryClient } from '@tanstack/react-query';
import { beforeAll, expect, test } from 'vitest';
import { resetPassword } from '../../scripts/reset-password';
import { createActions } from '../../src/data/actions';
import { fetchBook } from '../../src/data/book';
import { addDays, todayInBerlin } from '../../src/lib/dates';
import { occurrenceFrom } from '../../src/lib/recurring';
import { createBackup, parseBackup } from '../../src/lib/backup';
import { handleSync } from '../functions/splitwise-sync/handler';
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

test('loads all of more than 1,000 entries, and saves changes for real', async () => {
  const { device, user } = await signIn(ANNA);
  const { accounts, categories } = await fetchBook(device);
  const [cash, bank] = accounts;
  const [rent, groceries] = categories.filter(({ kind }) => kind === 'expense');
  if (!cash || !bank || !rent || !groceries) throw new Error('No starter data');

  const { error } = await device.from('transactions').insert(
    Array.from({ length: 2345 }, (_, index) => ({
      type: 'expense',
      amount_cents: 1,
      date: `2026-01-${String((index % 28) + 1).padStart(2, '0')}`,
      category_id: rent.id,
      account_id: cash.id,
    })),
  );
  expect(error).toBeNull();
  const { entries } = await fetchBook(device);
  expect(new Set(entries.map(({ id }) => id)).size).toBe(2345);

  const actions = createActions(device, new QueryClient(), user.id);
  const base = { date: '2026-02-01', title: 'Test', note: '', amountCents: 5 };
  const transfer = {
    ...base,
    id: crypto.randomUUID(),
    type: 'transfer' as const,
    accountId: cash.id,
    toAccountId: bank.id,
  };
  await actions.saveEntry(transfer);
  await actions.saveEntry(transfer);
  expect((await fetchBook(device)).entries[0]).toEqual(transfer);
  await actions.deleteEntry(transfer.id);
  expect((await fetchBook(device)).entries).toHaveLength(2345);
  await expect(actions.deleteAccount(bank.id)).rejects.toMatchObject({
    code: '23503',
  });

  await actions.mergeCategory(rent.id, groceries.id);
  await actions.saveCategory({ ...groceries, name: 'Food', archived: true });
  await actions.saveAccount({ ...bank, startingBalanceCents: -500 });
  await actions.setMonthStartDay(25);
  await actions.setTheme('dark');
  const book = await fetchBook(device);
  expect(
    book.entries.every(
      (entry) => entry.type !== 'transfer' && entry.categoryId === groceries.id,
    ),
  ).toBe(true);
  expect(book.categories.some(({ id }) => id === rent.id)).toBe(false);
  expect(book.categories).toContainEqual({
    ...groceries,
    name: 'Food',
    archived: true,
  });
  expect(book.accounts).toContainEqual({ ...bank, startingBalanceCents: -500 });
  expect(book.settings).toMatchObject({ monthStartDay: 25, theme: 'dark' });
});

test('restores a full backup in one step, and only for its owner', async () => {
  const { device, user } = await signIn(ANNA);
  const actions = createActions(device, new QueryClient(), user.id);
  const loaded = await fetchBook(device);
  const [category] = loaded.categories.filter(({ kind }) => kind === 'expense');
  const [account] = loaded.accounts;
  if (!category || !account) throw new Error('No data');
  const template = {
    type: 'expense' as const,
    amountCents: 78_000,
    title: 'Rent',
    note: '',
    accountId: account.id,
    categoryId: category.id,
  };
  const today = todayInBerlin();
  const rule = {
    ...template,
    id: crypto.randomUUID(),
    frequency: 'monthly' as const,
    startDate: today,
    nextDate: today,
    endDate: null,
    paused: false,
  };
  await actions.saveRule(rule);
  const limit = { categoryId: category.id, month: '2026-12-01' };
  await actions.saveBudget({ ...limit, limitCents: 100 });
  await actions.saveBudget({ ...limit, limitCents: 200 });
  await actions.saveBookmark({ ...template, id: crypto.randomUUID() });
  // Two devices open the app at the same moment.
  await Promise.all([fetchBook(device), fetchBook(device)]);
  const withRent = await fetchBook(device);
  const added = withRent.entries.filter(({ title }) => title === 'Rent');
  expect(added).toMatchObject([{ ...template, date: today }]);
  expect(withRent.rules).toMatchObject([
    { ...rule, nextDate: occurrenceFrom(today, 'monthly', addDays(today, 1)) },
  ]);
  expect(withRent.budgets).toEqual([{ ...limit, limitCents: 200 }]);

  const text = createBackup(
    await actions.fetchForBackup(),
    new Date().toISOString(),
  );
  const result = parseBackup(text);
  if (result.problem !== undefined) throw new Error(result.problem);
  const before = await fetchBook(device);
  expect(before.entries).toHaveLength(2346);

  await actions.rememberBackup('2026-12-29T12:00:00Z');
  await actions.deleteEntry(before.entries[0]?.id ?? '');
  await actions.setMonthStartDay(3);
  await actions.restoreBackup(result.backup);
  const after = await fetchBook(device);
  expect(after).toEqual({
    ...before,
    settings: { ...before.settings, lastBackupAt: after.settings.lastBackupAt },
  });
  expect(Date.parse(after.settings.lastBackupAt ?? '')).toBe(
    Date.parse('2026-12-29T12:00:00Z'),
  );

  const ben = await signIn(BEN);
  const bens = createActions(ben.device, new QueryClient(), ben.user.id);
  const bensBook = await fetchBook(ben.device);
  await expect(bens.restoreBackup(result.backup)).rejects.toMatchObject({
    code: '23505',
  });
  expect(await fetchBook(ben.device)).toEqual(bensBook);
  expect((await fetchBook(device)).entries).toHaveLength(2346);
});

test('syncs with Splitwise, for the owner only', async () => {
  const { device, user } = await signIn(ANNA);
  const ben = await signIn(BEN);
  const { error } = await newDevice(secretKey)
    .from('splitwise_connections')
    .insert({ user_id: user.id });
  expect(error).toBeNull();

  let share = '2.0';
  let updatedAt = '2027-01-10T12:00:00Z';
  // Answers instead of Splitwise, which is never contacted here.
  const pretendSplitwise = (input: RequestInfo | URL) => {
    const address = new URL(input instanceof Request ? input.url : input);
    const isFirst = address.searchParams.get('offset') === '0';
    return Promise.resolve(
      Response.json({
        user: { id: 7 },
        expenses: isFirst
          ? [
              {
                id: 1,
                description: 'Invented pizza',
                cost: '100.0',
                currency_code: 'EUR',
                date: '2027-01-10T12:00:00Z',
                updated_at: updatedAt,
                users: [{ user_id: 7, paid_share: '100.0', owed_share: share }],
              },
            ]
          : [],
      }),
    );
  };
  const sync = async (as: typeof device) => {
    const { data } = await as.auth.getSession();
    return handleSync(
      new Request('http://localhost', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${data.session?.access_token ?? ''}`,
        },
      }),
      {
        supabaseUrl: url,
        publishableKey: setting('PUBLISHABLE_KEY'),
        secretKey,
        splitwiseKey: 'invented',
        fetch: pretendSplitwise,
        wait: () => Promise.resolve(),
      },
    );
  };

  const actions = createActions(device, new QueryClient(), user.id);
  expect((await sync(device)).status).toBe(409);
  await actions.connectSplitwise();
  expect((await sync(ben.device)).status).toBe(403);
  expect(await (await sync(device)).json()).toMatchObject({ added: 1 });
  expect(await (await sync(device)).json()).toMatchObject({ added: 0 });

  const book = await fetchBook(device);
  expect(book.splitwise).toMatchObject({ isConnected: true });
  expect(book.splitwise?.syncs).toHaveLength(2);
  const [item] = book.imports;
  const category = book.categories.find(({ kind }) => kind === 'expense');
  const [account] = book.accounts;
  if (!item || !category || !account) throw new Error('No data');
  const pizza = {
    id: crypto.randomUUID(),
    type: 'expense' as const,
    amountCents: 200,
    date: '2027-01-10',
    title: 'Invented pizza',
    note: '',
    accountId: account.id,
    categoryId: category.id,
  };
  const client = new QueryClient();
  client.setQueryData(['book'], book);
  const approver = createActions(device, client, user.id);
  await approver.approveImport(item, pizza);

  share = '3.5';
  updatedAt = '2027-01-11T12:00:00Z';
  expect(await (await sync(device)).json()).toMatchObject({ updated: 1 });
  const after = await fetchBook(device);
  expect(after.entries.find(({ id }) => id === pizza.id)).toEqual({
    ...pizza,
    amountCents: 350,
    isImported: true,
  });
  expect((await fetchBook(ben.device)).splitwise).toBeNull();

  const text = createBackup(
    await actions.fetchForBackup(),
    new Date().toISOString(),
  );
  const result = parseBackup(text);
  if (result.problem !== undefined) throw new Error(result.problem);
  await approver.restoreBackup(result.backup);
  expect((await fetchBook(device)).imports).toEqual(after.imports);
  expect(await (await sync(device)).json()).toMatchObject({
    added: 0,
    updated: 0,
  });
  await approver.disconnectSplitwise(true);
  expect((await fetchBook(device)).imports).toEqual([]);
});

test('a device gets notifications only while its session lasts', async () => {
  const server = newDevice(secretKey);
  const devices = async () => {
    const { data, error } = await server.from('push_devices').select('id');
    expect(error).toBeNull();
    return data?.length;
  };
  const add = async ({ device }: Awaited<ReturnType<typeof signIn>>) => {
    const { error } = await device.from('push_devices').insert({
      endpoint: `https://web.push.apple.com/${crypto.randomUUID()}`,
      p256dh: 'A'.repeat(87),
      auth: 'B'.repeat(22),
    });
    return error?.code;
  };
  const [phone, mac] = [await signIn(ANNA), await signIn(ANNA)];
  expect(await add(phone)).toBeUndefined();
  expect(await add(mac)).toBeUndefined();
  expect(await add(await signIn(BEN))).toBe('23503');
  expect(await devices()).toBe(2);
  await phone.device.auth.refreshSession();
  expect(await devices()).toBe(2);
  await phone.device.auth.signOut({ scope: 'local' });
  expect(await devices()).toBe(1);
  await mac.device.auth.signOut({ scope: 'global' });
  expect(await devices()).toBe(0);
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
