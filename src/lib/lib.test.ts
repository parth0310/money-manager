import { expect, test } from 'vitest';
import {
  addDays,
  addMonths,
  daysInMonth,
  shiftMonths,
  todayInBerlin,
  weekdayIndex,
} from './dates';
import { groupByDay, sumEntries, type Entry } from './entries';
import { formatCompactEuro, formatEuro, formatSignedEuro } from './money';

const entries: Entry[] = [
  {
    id: '1',
    date: '2026-03-01',
    type: 'income',
    amountCents: 10000,
    title: 'A',
    account: 'Bank',
    category: 'Gift',
  },
  {
    id: '2',
    date: '2026-03-02',
    type: 'expense',
    amountCents: 2550,
    title: 'B',
    account: 'Bank',
    category: 'Gym',
  },
  {
    id: '3',
    date: '2026-03-02',
    type: 'transfer',
    amountCents: 9999,
    title: 'C',
    account: 'Bank',
    toAccount: 'Cash',
  },
];

test('formats cents as German euros', () => {
  expect(formatEuro(123456)).toBe('1.234,56\u00a0€');
  expect(formatEuro(-5)).toBe('−0,05\u00a0€');
  expect(formatSignedEuro(100)).toBe('+1,00\u00a0€');
  expect(formatSignedEuro(0)).toBe('0,00\u00a0€');
  expect(formatCompactEuro(-285000)).toBe('−2.850');
});

test('leaves transfers out of income and expenses', () => {
  expect(sumEntries(entries)).toEqual({
    income: 10000,
    expenses: 2550,
    total: 7450,
  });
});

test('groups entries by day, newest first', () => {
  expect(
    groupByDay(entries).map((day) => [day.date, day.entries.length]),
  ).toEqual([
    ['2026-03-02', 2],
    ['2026-03-01', 1],
  ]);
});

test('uses the date in Berlin, not in UTC', () => {
  expect(todayInBerlin(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
  expect(todayInBerlin(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01');
});

test('handles year ends, leap years and weeks starting on Monday', () => {
  expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({
    year: 2027,
    month: 1,
  });
  expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({
    year: 2025,
    month: 12,
  });
  expect(daysInMonth({ year: 2028, month: 2 })).toBe(29);
  expect(weekdayIndex('2026-12-28')).toBe(0);
  expect(weekdayIndex('2026-12-27')).toBe(6);
});

test('steps by day and month without skipping short months', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  expect(shiftMonths('2026-01-31', 1)).toBe('2026-02-28');
  expect(shiftMonths('2028-02-29', 12)).toBe('2029-02-28');
});
