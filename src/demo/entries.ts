import {
  addMonths,
  daysInMonth,
  monthOf,
  toIsoDate,
  type IsoDate,
  type Month,
} from '../lib/dates';
import type { Entry } from '../lib/entries';

// Invented data for the design phase. Phase 3 replaces it with real entries.
type Template = [
  day: number,
  type: Entry['type'],
  cents: number,
  /** A category, or the receiving account of a transfer. */
  target: string,
  title: string,
  account: string,
];

const FIXED = new Set([
  'rent',
  'health-insurance',
  'gym',
  'mobile-plan',
  'wifi',
  'subscriptions',
  'salary',
]);

const TEMPLATES: Template[] = [
  [1, 'expense', 78000, 'rent', 'Rent', 'bank'],
  [2, 'transfer', 7500, 'cash', 'Cash withdrawal', 'bank'],
  [2, 'expense', 1499, 'mobile-plan', 'Mobile plan', 'bank'],
  [3, 'expense', 4327, 'groceries', 'Weekly shop', 'card'],
  [5, 'expense', 1250, 'food-out', 'Lunch with Mira', 'cash'],
  [6, 'expense', 3499, 'wifi', 'Home internet', 'bank'],
  [8, 'expense', 3862, 'groceries', 'Weekly shop', 'card'],
  [9, 'expense', 2990, 'gym', 'Gym membership', 'bank'],
  [11, 'expense', 2800, 'haircut', 'Haircut', 'cash'],
  [12, 'expense', 2400, 'activities', 'Museum tickets', 'card'],
  [14, 'expense', 5218, 'groceries', 'Weekly shop', 'card'],
  [15, 'expense', 12640, 'health-insurance', 'Health insurance', 'bank'],
  [16, 'expense', 1890, 'food-out', 'Pizza night', 'card'],
  [18, 'expense', 1099, 'subscriptions', 'Music streaming', 'card'],
  [19, 'income', 2495, 'refund', 'Returned headphones', 'card'],
  [20, 'expense', 6490, 'shopping', 'Running shoes', 'card'],
  [22, 'expense', 4655, 'groceries', 'Weekly shop', 'card'],
  [24, 'expense', 3420, 'food-out', 'Dinner with friends', 'card'],
  [26, 'transfer', 32500, 'card', 'Card payment', 'bank'],
  [27, 'expense', 2984, 'groceries', 'Farmers market', 'cash'],
  [28, 'income', 285000, 'salary', 'Salary', 'bank'],
  [29, 'expense', 480, 'food-out', 'Coffee and cake', 'cash'],
  [29, 'expense', 1876, 'groceries', 'Bakery and fruit', 'card'],
  [28, 'transfer', 120000, 'savings', 'Monthly saving', 'bank'],
];

// One-off entries, so that the months of a year differ from each other.
const ONE_OFFS: Partial<Record<number, Template>> = {
  3: [10, 'expense', 8900, 'activities', 'Concert tickets', 'card'],
  5: [10, 'expense', 64900, 'shopping', 'New bicycle', 'bank'],
  6: [10, 'income', 10000, 'gift', 'Birthday money', 'cash'],
  8: [10, 'expense', 168000, 'activities', 'Summer holiday', 'savings'],
  11: [10, 'expense', 18900, 'shopping', 'Winter coat', 'card'],
};

/** The same month always gets the same entries. Future days stay empty. */
export function getDemoEntries(month: Month, today: IsoDate): Entry[] {
  const lastDay = daysInMonth(month);
  const seed = month.year * 12 + month.month;
  const oneOff = ONE_OFFS[month.month];
  const templates = oneOff ? [...TEMPLATES, oneOff] : TEMPLATES;

  return templates.flatMap((template, index): Entry[] => {
    const [day, type, cents, target, title, accountId] = template;
    const date = toIsoDate(month, day);
    if (day > lastDay || date > today) return [];

    const varies = type !== 'transfer' && !FIXED.has(target);
    const percent = varies ? 85 + ((seed * 37 + index * 53) % 31) : 100;
    const base = {
      id: `${date}-${index}`,
      date,
      amountCents: Math.round((cents * percent) / 100),
      title,
      note: title === 'Dinner with friends' ? 'Split between four of us' : '',
      accountId,
    };
    return type === 'transfer'
      ? [{ ...base, type, toAccountId: target }]
      : [{ ...base, type, categoryId: target }];
  });
}

/** Every month from January of last year until today. */
export function getDemoHistory(today: IsoDate): Entry[] {
  const { year, month } = monthOf(today);
  return Array.from({ length: 12 + month }, (_, index) =>
    getDemoEntries(addMonths({ year: year - 1, month: 1 }, index), today),
  ).flat();
}
