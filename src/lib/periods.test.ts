import { describe, expect, test } from 'vitest';
import {
  getRange,
  monthContaining,
  rangeOfMonth,
  shiftPeriod,
  shiftRange,
} from './periods';
import { addDays } from './dates';

test('uses calendar months when the month starts on the 1st', () => {
  expect(getRange('month', '2028-02-10', 1)).toEqual({
    from: '2028-02-01',
    to: '2028-02-29',
  });
  expect(getRange('year', '2026-12-31', 1)).toEqual({
    from: '2026-01-01',
    to: '2026-12-31',
  });
  expect(getRange('week', '2027-01-01', 25)).toEqual({
    from: '2026-12-28',
    to: '2027-01-03',
  });
});

describe('a month that starts on the 25th', () => {
  test('is named after the day it starts', () => {
    expect(getRange('month', '2027-02-24', 25)).toEqual({
      from: '2027-01-25',
      to: '2027-02-24',
    });
    expect(monthContaining('2027-02-24', 25)).toEqual({ year: 2027, month: 1 });
    expect(monthContaining('2027-02-25', 25)).toEqual({ year: 2027, month: 2 });
    expect(monthContaining('2027-01-24', 25)).toEqual({
      year: 2026,
      month: 12,
    });
  });

  test('makes a year of its twelve months', () => {
    expect(getRange('year', '2027-01-10', 25)).toEqual({
      from: '2026-01-25',
      to: '2027-01-24',
    });
  });
});

test('starts on the last day when a month is too short', () => {
  expect(rangeOfMonth({ year: 2027, month: 2 }, 31)).toEqual({
    from: '2027-02-28',
    to: '2027-03-30',
  });
});

test.each([1, 2, 15, 25, 28, 29, 30, 31])(
  'with start day %i, every day belongs to exactly one month',
  (startDay) => {
    let end = rangeOfMonth({ year: 2026, month: 12 }, startDay).to;
    for (let index = 0; index < 26; index += 1) {
      const month = {
        year: 2027 + Math.floor(index / 12),
        month: (index % 12) + 1,
      };
      const range = rangeOfMonth(month, startDay);
      expect(range.from).toBe(addDays(end, 1));
      expect(monthContaining(range.from, startDay)).toEqual(month);
      expect(monthContaining(range.to, startDay)).toEqual(month);
      end = range.to;
    }
  },
);

test.each([1, 25, 29, 30, 31])(
  'with start day %i, the arrows never skip a month',
  (startDay) => {
    for (const start of ['2027-01-31', '2028-02-29', '2027-03-30']) {
      for (const direction of [1, -1]) {
        let date = start;
        for (let step = 0; step < 24; step += 1) {
          const before = monthContaining(date, startDay);
          date = shiftPeriod('month', date, direction, startDay);
          const after = monthContaining(date, startDay);
          expect(
            (after.year - before.year) * 12 + after.month - before.month,
          ).toBe(direction);
        }
      }
    }
  },
);

test('moves a custom range by its own length', () => {
  expect(shiftRange({ from: '2026-03-01', to: '2026-03-10' }, -1)).toEqual({
    from: '2026-02-19',
    to: '2026-02-28',
  });
});
