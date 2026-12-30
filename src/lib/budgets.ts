import type { Category } from './categories';
import { toIsoDate, type IsoDate, type Month } from './dates';
import type { Entry } from './entries';

export interface Budget {
  categoryId: string;
  /** The first of the month from which the limit is valid. */
  month: IsoDate;
  /** Empty means: no limit from this month on. */
  limitCents: number | null;
}

export const budgetMonth = (month: Month) => toIsoDate(month, 1);

/** Replaces the limit of the same category and month. Newest month first. */
export const putBudget = (budgets: readonly Budget[], budget: Budget) =>
  [
    ...budgets.filter(
      ({ categoryId, month }) =>
        categoryId !== budget.categoryId || month !== budget.month,
    ),
    budget,
  ].sort((a, b) => b.month.localeCompare(a.month));

/** The newest limit that was set in this month or before it. */
export function limitFor(
  budgets: readonly Budget[],
  categoryId: string,
  month: Month,
): number | null {
  const wanted = budgetMonth(month);
  let newest: Budget | undefined;
  for (const budget of budgets) {
    if (budget.categoryId !== categoryId || budget.month > wanted) continue;
    if (!newest || budget.month > newest.month) newest = budget;
  }
  return newest?.limitCents ?? null;
}

export interface BudgetLine {
  category: Category;
  limitCents: number;
  usedCents: number;
  /** Negative when more was spent than planned. */
  leftCents: number;
}

/** Every category with a limit, and the ones that could still get one. */
export function budgetOverview(
  budgets: readonly Budget[],
  categories: readonly Category[],
  monthEntries: readonly Entry[],
  month: Month,
) {
  const lines: BudgetLine[] = [];
  const withoutLimit: Category[] = [];
  for (const category of categories) {
    if (category.kind !== 'expense') continue;
    const limitCents = limitFor(budgets, category.id, month);
    if (limitCents === null) {
      if (!category.archived) withoutLimit.push(category);
      continue;
    }
    let usedCents = 0;
    for (const entry of monthEntries) {
      if (entry.type === 'expense' && entry.categoryId === category.id) {
        usedCents += entry.amountCents;
      }
    }
    lines.push({
      category,
      limitCents,
      usedCents,
      leftCents: limitCents - usedCents,
    });
  }
  const sum = (pick: (line: BudgetLine) => number) =>
    lines.reduce((total, line) => total + pick(line), 0);
  return {
    lines,
    withoutLimit,
    limitCents: sum((line) => line.limitCents),
    usedCents: sum((line) => line.usedCents),
    leftCents: sum((line) => line.leftCents),
  };
}
