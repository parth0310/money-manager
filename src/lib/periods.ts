import {
  addDays,
  addMonths,
  daysInMonth,
  monthOf,
  shiftMonths,
  toIsoDate,
  weekdayIndex,
  type IsoDate,
  type Month,
} from './dates';
import type { DateRange } from './entries';

export type Period = 'week' | 'month' | 'year';

/**
 * A month can start on another day than the 1st, for example on payday.
 * It is named after the day it starts: with 25 as the start day, January is
 * 25 January to 24 February. In a month that is too short, it starts on the
 * last day.
 */
export const startOfMonth = (month: Month, startDay: number): IsoDate =>
  toIsoDate(month, Math.min(startDay, daysInMonth(month)));

export function monthContaining(date: IsoDate, startDay: number): Month {
  const month = monthOf(date);
  return date < startOfMonth(month, startDay) ? addMonths(month, -1) : month;
}

export const rangeOfMonth = (month: Month, startDay: number): DateRange => ({
  from: startOfMonth(month, startDay),
  to: addDays(startOfMonth(addMonths(month, 1), startDay), -1),
});

export function getRange(
  period: Period,
  date: IsoDate,
  startDay: number,
): DateRange {
  if (period === 'week') {
    const monday = addDays(date, -weekdayIndex(date));
    return { from: monday, to: addDays(monday, 6) };
  }
  const month = monthContaining(date, startDay);
  if (period === 'month') return rangeOfMonth(month, startDay);
  return {
    from: startOfMonth({ year: month.year, month: 1 }, startDay),
    to: addDays(startOfMonth({ year: month.year + 1, month: 1 }, startDay), -1),
  };
}

/** Moves to another period and keeps the day where possible. */
export function shiftPeriod(
  period: Period,
  date: IsoDate,
  count: number,
  startDay: number,
): IsoDate {
  if (period === 'week') return addDays(date, count * 7);
  const months = period === 'year' ? count * 12 : count;
  const target = addMonths(monthContaining(date, startDay), months);
  const { from, to } = rangeOfMonth(target, startDay);
  const sameDay = shiftMonths(date, months);
  return sameDay >= from && sameDay <= to ? sameDay : from;
}

/** Moves a custom range by its own length. */
export function shiftRange({ from, to }: DateRange, count: number): DateRange {
  const dayMs = 24 * 60 * 60 * 1000;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / dayMs) + 1;
  return { from: addDays(from, days * count), to: addDays(to, days * count) };
}
