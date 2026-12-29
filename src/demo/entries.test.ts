import { expect, test } from 'vitest';
import { sumEntries } from '../lib/entries';
import { getDemoEntries } from './entries';

test('leaves out days after today', () => {
  const dates = getDemoEntries({ year: 2026, month: 12 }, '2026-12-08').map(
    (entry) => entry.date,
  );
  expect(dates.length).toBeGreaterThan(0);
  expect(dates.every((date) => date <= '2026-12-08')).toBe(true);
});

test('includes a month that spends more than it earns', () => {
  const august = getDemoEntries({ year: 2026, month: 8 }, '2026-12-31');
  expect(sumEntries(august).total).toBeLessThan(0);
});
