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
import type { CategoryKind } from './categories';
import type { DateRange, Entry } from './entries';

export type Period = 'week' | 'month' | 'year';

export function getRange(period: Period, date: IsoDate): DateRange {
  const month = monthOf(date);
  switch (period) {
    case 'week': {
      const monday = addDays(date, -weekdayIndex(date));
      return { from: monday, to: addDays(monday, 6) };
    }
    case 'month':
      return {
        from: toIsoDate(month, 1),
        to: toIsoDate(month, daysInMonth(month)),
      };
    case 'year':
      return { from: `${month.year}-01-01`, to: `${month.year}-12-31` };
  }
}

export function shiftPeriod(period: Period, date: IsoDate, count: number) {
  if (period === 'week') return addDays(date, count * 7);
  return shiftMonths(date, period === 'year' ? count * 12 : count);
}

/** Moves a custom range by its own length. */
export function shiftRange({ from, to }: DateRange, count: number): DateRange {
  const dayMs = 24 * 60 * 60 * 1000;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / dayMs) + 1;
  return { from: addDays(from, days * count), to: addDays(to, days * count) };
}

/** Whole percentages that always add up to exactly 100. */
export function toPercentages(values: readonly number[]): number[] {
  const sum = values.reduce((total, value) => total + value, 0);
  if (sum <= 0) return values.map(() => 0);

  const parts = values.map((value, index) => {
    const exact = (value * 100) / sum;
    return { index, whole: Math.floor(exact), rest: exact % 1 };
  });
  let missing = 100 - parts.reduce((total, part) => total + part.whole, 0);
  for (const part of [...parts].sort((a, b) => b.rest - a.rest)) {
    if (missing <= 0) break;
    part.whole += 1;
    missing -= 1;
  }
  return parts.map((part) => part.whole);
}

export interface CategoryShare {
  categoryId: string;
  cents: number;
  percent: number;
}

/** Category totals, largest first. */
export function categoryShares(
  entries: readonly Entry[],
  kind: CategoryKind,
): CategoryShare[] {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    if (entry.type !== kind) continue;
    totals.set(
      entry.categoryId,
      (totals.get(entry.categoryId) ?? 0) + entry.amountCents,
    );
  }
  const sorted = [...totals].sort((a, b) => b[1] - a[1]);
  const percentages = toPercentages(sorted.map(([, cents]) => cents));
  return sorted.map(([categoryId, cents], index) => ({
    categoryId,
    cents,
    percent: percentages[index] ?? 0,
  }));
}

/** Six monthly totals for one category, oldest first. */
export function categoryTrend(
  entries: readonly Entry[],
  categoryId: string,
  lastMonth: Month,
) {
  return Array.from({ length: 6 }, (_, index) => {
    const month = addMonths(lastMonth, index - 5);
    const prefix = toIsoDate(month, 1).slice(0, 7);
    let cents = 0;
    for (const entry of entries) {
      if (
        entry.type !== 'transfer' &&
        entry.categoryId === categoryId &&
        entry.date.startsWith(prefix)
      ) {
        cents += entry.amountCents;
      }
    }
    return { month, cents };
  });
}
