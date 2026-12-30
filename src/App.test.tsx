import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test } from 'vitest';
import { App } from './App';
import { SESSION_KEY } from './lib/supabase';
import { answerFetchWith } from './test/fakeFetch';
import { FakeSupabase } from './test/fakeSupabase';

beforeEach(() => {
  const server = new FakeSupabase();
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ ...server.createSession(), expires_at: 4_000_000_000 }),
  );
  answerFetchWith(server);
});

test.each([
  ['/', 'Transactions'],
  ['/unknown-page', 'Transactions'],
  ['/search', 'Search'],
  ['/entry/new', 'Add entry'],
  ['/entry/missing', 'Edit entry'],
  ['/stats', 'Stats'],
  ['/stats/groceries', 'Groceries'],
  ['/accounts', 'Accounts'],
  ['/accounts/card', 'Card'],
  ['/more', 'More'],
  ['/more/account', 'My account'],
  ['/more/categories/gym', 'Edit category'],
])('%s shows the %s screen', async (path, name) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    await screen.findByRole('heading', { level: 1, name }, { timeout: 5000 }),
  ).toBeInTheDocument();
});
