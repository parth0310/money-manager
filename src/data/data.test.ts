import { QueryClient } from '@tanstack/react-query';
import { createClient } from '@supabase/supabase-js';
import { beforeEach, expect, test } from 'vitest';
import type { Database } from '../lib/database.types';
import { addDays, todayInBerlin } from '../lib/dates';
import type { Entry } from '../lib/entries';
import type { Rule, Template } from '../lib/recurring';
import { answerFetchWith } from '../test/fakeFetch';
import { FAKE_URL, FakeSupabase } from '../test/fakeSupabase';
import { BOOK_KEY, createActions } from './actions';
import { createBackup, parseBackup } from '../lib/backup';
import { fetchBook, type Book } from './book';

let server: FakeSupabase;
let token: string;

beforeEach(() => {
  server = new FakeSupabase();
  token = server.createSession().access_token;
  answerFetchWith(server);
});

function connect() {
  const db = createClient<Database>(FAKE_URL, 'key', {
    accessToken: () => Promise.resolve(token),
  });
  const client = new QueryClient();
  const actions = createActions(db, client, server.users[0]?.id ?? '');
  const book = () => {
    const data = client.getQueryData<Book>(BOOK_KEY);
    if (!data) throw new Error('Nothing is loaded');
    return data;
  };
  const load = () =>
    client.query({ queryKey: BOOK_KEY, queryFn: () => fetchBook(db) });
  return { actions, book, client, load };
}

const coffee: Entry = {
  id: 'coffee',
  type: 'expense',
  amountCents: 350,
  date: '2026-12-29',
  title: 'Coffee',
  note: '',
  accountId: 'cash',
  categoryId: 'food-out',
};

const coffeeTemplate: Template = {
  type: 'expense',
  amountCents: 350,
  title: 'Coffee',
  note: '',
  accountId: 'cash',
  categoryId: 'food-out',
};
// Starts tomorrow, whatever day the test runs.
const tomorrow = addDays(todayInBerlin(), 1);
const rent: Rule = {
  id: 'rent-rule',
  type: 'expense',
  amountCents: 78_000,
  title: 'Rent',
  note: '',
  accountId: 'bank',
  categoryId: 'rent',
  frequency: 'monthly',
  startDate: tomorrow,
  nextDate: tomorrow,
  endDate: null,
  paused: false,
};
const limit = { categoryId: 'rent', month: '2026-12-01', limitCents: 80_000 };

/** Gives Anna the connection, with one expense waiting. */
function addSplitwise() {
  const own = { user_id: server.users[0]?.id ?? '' };
  server.rows('splitwise_connections').push({
    ...own,
    start_date: '2027-01-01',
    is_connected: true,
    last_sync_at: null,
  });
  server.rows('splitwise_imports').push({
    ...own,
    id: 'waiting',
    external_id: 1,
    external_updated_at: '2027-01-10T00:00:00Z',
    date: '2027-01-10',
    title: 'Pizza',
    amount_cents: 200,
    status: 'pending',
    reason: null,
    transaction_id: null,
    created_at: '2027-01-10T00:00:00Z',
  });
}
const pizza: Entry = {
  ...coffee,
  id: 'pizza',
  title: 'Pizza',
  amountCents: 200,
  date: '2027-01-10',
};

test('loads every entry, even when the server sends only a few at a time', async () => {
  server.maxRows = 70;
  const { load } = connect();
  const { entries } = await load();
  expect(entries.length).toBeGreaterThan(400);
  expect(entries).toHaveLength(server.rows('transactions').length);
  expect(new Set(entries.map(({ id }) => id)).size).toBe(entries.length);
  const dates = entries.map(({ date }) => date);
  expect(dates).toEqual([...dates].sort().reverse());
});

test('saving the same entry twice keeps one entry', async () => {
  const { actions, book, load } = connect();
  await load();
  await actions.saveEntry(coffee);
  await actions.saveEntry(coffee);
  expect(
    server.rows('transactions').filter(({ id }) => id === 'coffee'),
  ).toHaveLength(1);
  expect(book().entries.filter(({ id }) => id === 'coffee')).toHaveLength(1);
  expect(book().entries[0]).toEqual(coffee);
});

test('a deleted entry is hidden, kept on the server and can come back', async () => {
  const { actions, book, load } = connect();
  await load();
  await actions.saveEntry(coffee);
  await actions.deleteEntry('coffee');
  expect(book().entries.some(({ id }) => id === 'coffee')).toBe(false);
  const saved = server.rows('transactions').find(({ id }) => id === 'coffee');
  expect(saved?.deleted_at).toEqual(expect.any(String));
  await actions.saveEntry(coffee);
  expect((await load()).entries).toContainEqual(coffee);
});

test('quick taps on the order buttons all count', async () => {
  const { actions, book, load } = connect();
  await load();
  await Promise.all([
    actions.moveCategory('gym', -1),
    actions.moveCategory('gym', -1),
    actions.moveCategory('gym', -1),
  ]);
  const names = () =>
    book()
      .categories.slice(0, 3)
      .map(({ id }) => id);
  expect(names()).toEqual(['rent', 'gym', 'groceries']);
  await load();
  expect(names()).toEqual(['rent', 'gym', 'groceries']);
});

test('a refused change is reported and not shown', async () => {
  const { actions, book, load } = connect();
  await load();
  await expect(actions.deleteAccount('bank')).rejects.toMatchObject({
    code: '23503',
  });
  expect(book().accounts.some(({ id }) => id === 'bank')).toBe(true);
});

test('restoring a backup brings back exactly what it holds', async () => {
  const { actions, book, load } = connect();
  await load();
  await actions.saveRule(rent);
  await actions.saveBookmark({ ...coffeeTemplate, id: 'mark' });
  await actions.saveBudget(limit);
  addSplitwise();
  await load();
  const [waiting] = book().imports;
  if (!waiting) throw new Error('Nothing is waiting');
  await actions.approveImport(waiting, pizza);
  const before = await load();
  const text = createBackup(
    await actions.fetchForBackup(),
    '2026-12-29T12:00:00Z',
  );
  await actions.saveEntry(coffee);
  await actions.setMonthStartDay(25);
  await actions.deleteRule(rent.id);
  await actions.deleteBookmark('mark');
  await actions.saveBudget({ ...limit, limitCents: null });
  await actions.deleteEntry(before.entries[0]?.id ?? '');
  const result = parseBackup(text);
  if (result.problem !== undefined) throw new Error(result.problem);

  await actions.restoreBackup(result.backup);
  expect(book()).toEqual(before);
  expect(await load()).toEqual(before);
});

test('a change during a refresh does not leave old data on the screen', async () => {
  const { actions, book, load } = connect();
  const old = await load();
  await actions.saveEntry(coffee);
  // The screen starts with an old copy and is just loading the newest data.
  const { actions: later, book: screen, client, load: refresh } = connect();
  client.setQueryData(BOOK_KEY, old, { updatedAt: 1 });
  const refreshing = refresh().catch(() => undefined);
  await later.saveEntry({ ...coffee, id: 'tea', title: 'Tea' });
  await refreshing;
  await refresh();
  expect(screen().entries).toHaveLength(book().entries.length + 1);
});

test('missed repeating entries are added once when the app loads', async () => {
  const { actions, load } = connect();
  await load();
  const start = addDays(todayInBerlin(), -14);
  await actions.saveRule({
    ...rent,
    frequency: 'weekly',
    startDate: start,
    nextDate: start,
  });
  const dates = async () =>
    (await load()).entries
      .filter(
        ({ title, amountCents }) => title === 'Rent' && amountCents === 78_000,
      )
      .filter(({ date }) => date >= start)
      .map(({ date }) => date);
  const expected = [todayInBerlin(), addDays(start, 7), start];
  const first = await dates();
  expect(first).toEqual(expect.arrayContaining(expected));
  expect(await dates()).toEqual(first);
  expect(
    server.rows('transactions').filter((row) => row.source === 'recurring'),
  ).toHaveLength(3);
});

test('a budget can be changed for the same month without a second row', async () => {
  const { actions, load } = connect();
  await load();
  await actions.saveBudget(limit);
  await actions.saveBudget({ ...limit, limitCents: 90_000 });
  expect((await load()).budgets).toEqual([{ ...limit, limitCents: 90_000 }]);
});

test('an approved expense becomes one entry, and deleting it ignores it', async () => {
  const { actions, book, load } = connect();
  addSplitwise();
  const before = (await load()).entries.length;
  const [waiting] = book().imports;
  if (!waiting) throw new Error('Nothing is waiting');
  await actions.approveImport(waiting, pizza);
  const shown = book();
  expect(shown.entries).toHaveLength(before + 1);
  expect(await load()).toEqual(shown);
  expect(shown.imports).toMatchObject([
    { status: 'approved', entryId: 'pizza' },
  ]);

  await actions.deleteEntry('pizza');
  expect((await load()).imports).toMatchObject([{ status: 'ignored' }]);
  await actions.saveEntry({ ...pizza, isImported: true });
  expect((await load()).imports).toMatchObject([{ status: 'approved' }]);
});

test('a failed sync says why', async () => {
  const { actions, load } = connect();
  await load();
  await expect(actions.syncSplitwise()).rejects.toMatchObject({
    code: 'not_allowed',
    status: 403,
  });
  server.onSync = () => ({
    status: 200,
    body: { added: 2, updated: 0, deleted: 0, failed: 0, not_imported: 0 },
  });
  expect(await actions.syncSplitwise()).toMatchObject({ added: 2 });
});
