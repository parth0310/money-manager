import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test } from 'vitest';
import { App } from './App';

test.each([
  ['/', 'Transactions'],
  ['/unknown-page', 'Transactions'],
  ['/stats', 'Stats'],
  ['/entry/new', 'Add entry'],
])('%s shows the %s screen', (path, name) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument();
});
