import { QueryClient } from '@tanstack/react-query';
import { createClient } from '@supabase/supabase-js';
import { beforeEach, expect, test } from 'vitest';
import type { Database } from '../lib/database.types';
import type { Entry } from '../lib/entries';
import { answerFetchWith } from '../test/fakeFetch';
import { FAKE_URL, FakeSupabase } from '../test/fakeSupabase';
import { BOOK_KEY, createActions } from './actions';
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
  return { actions, book, load };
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
