import type { CategoryKind } from './categories';
import { addMonths, type Month } from './dates';
import { inRange, sumEntries, type Entry } from './entries';
import { rangeOfMonth } from './periods';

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
  startDay: number,
) {
  const own = entries.filter(
    (entry) => entry.type !== 'transfer' && entry.categoryId === categoryId,
  );
  return Array.from({ length: 6 }, (_, index) => {
    const month = addMonths(lastMonth, index - 5);
    const cents = inRange(own, rangeOfMonth(month, startDay)).reduce(
      (sum, entry) => sum + entry.amountCents,
      0,
    );
    return { month, cents };
  });
}

/** Income, expenses and result of each month with entries, newest first. */
export function monthTotals(
  year: number,
  entries: readonly Entry[],
  startDay: number,
) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = { year, month: 12 - index };
    const monthEntries = inRange(entries, rangeOfMonth(month, startDay));
    return {
      month,
      count: monthEntries.length,
      totals: sumEntries(monthEntries),
    };
  }).filter(({ count }) => count > 0);
}
