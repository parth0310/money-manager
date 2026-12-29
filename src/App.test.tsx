import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test } from 'vitest';
import { App } from './App';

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
