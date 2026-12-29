import { daysInMonth, toIsoDate, type IsoDate, type Month } from '../lib/dates';
import type { Entry } from '../lib/entries';

// Invented data for the design phase. Phase 3 replaces it with real entries.
type Template =
  | [
      day: number,
      type: 'expense' | 'income',
      cents: number,
      category: string,
      title: string,
      account: string,
    ]
  | [
      day: number,
      type: 'transfer',
      cents: number,
      toAccount: string,
      title: string,
      account: string,
    ];

const FIXED = new Set([
  'Rent',
  'Health insurance',
  'Gym',
  'Mobile plan',
  'WiFi',
  'Subscriptions',
  'Salary',
]);

const TEMPLATES: Template[] = [
  [1, 'expense', 78000, 'Rent', 'Rent', 'Bank'],
  [2, 'transfer', 15000, 'Cash', 'Cash withdrawal', 'Bank'],
  [2, 'expense', 1499, 'Mobile plan', 'Mobile plan', 'Bank'],
  [3, 'expense', 4327, 'Groceries', 'Weekly shop', 'Card'],
  [5, 'expense', 1250, 'Food out', 'Lunch with Mira', 'Cash'],
  [6, 'expense', 3499, 'WiFi', 'Home internet', 'Bank'],
  [8, 'expense', 3862, 'Groceries', 'Weekly shop', 'Card'],
  [9, 'expense', 2990, 'Gym', 'Gym membership', 'Bank'],
  [11, 'expense', 2800, 'Haircut', 'Haircut', 'Cash'],
  [12, 'expense', 2400, 'Activities', 'Museum tickets', 'Card'],
  [14, 'expense', 5218, 'Groceries', 'Weekly shop', 'Card'],
  [15, 'expense', 12640, 'Health insurance', 'Health insurance', 'Bank'],
  [16, 'expense', 1890, 'Food out', 'Pizza night', 'Card'],
  [18, 'expense', 1099, 'Subscriptions', 'Music streaming', 'Card'],
  [19, 'income', 2495, 'Refund', 'Returned headphones', 'Card'],
  [20, 'expense', 6490, 'Shopping', 'Running shoes', 'Card'],
  [22, 'expense', 4655, 'Groceries', 'Weekly shop', 'Card'],
  [24, 'expense', 3420, 'Food out', 'Dinner with friends', 'Card'],
  [26, 'transfer', 25000, 'Card', 'Card payment', 'Bank'],
  [27, 'expense', 2984, 'Groceries', 'Farmers market', 'Cash'],
  [28, 'income', 285000, 'Salary', 'Salary', 'Bank'],
  [29, 'expense', 480, 'Food out', 'Coffee and cake', 'Cash'],
  [29, 'expense', 1876, 'Groceries', 'Bakery and fruit', 'Card'],
];

// One-off entries, so that the months of a year differ from each other.
const ONE_OFFS: Partial<Record<number, Template>> = {
  3: [10, 'expense', 8900, 'Activities', 'Concert tickets', 'Card'],
  5: [10, 'expense', 64900, 'Shopping', 'New bicycle', 'Bank'],
  6: [10, 'income', 10000, 'Gift', 'Birthday money', 'Cash'],
  8: [10, 'expense', 168000, 'Activities', 'Summer holiday', 'Bank'],
  11: [10, 'expense', 18900, 'Shopping', 'Winter coat', 'Card'],
};

/** The same month always gets the same entries. Future days stay empty. */
export function getDemoEntries(month: Month, today: IsoDate): Entry[] {
  const lastDay = daysInMonth(month);
  const seed = month.year * 12 + month.month;

  const oneOff = ONE_OFFS[month.month];
  const templates = oneOff ? [...TEMPLATES, oneOff] : TEMPLATES;

  return templates.flatMap((template, index): Entry[] => {
    const [day, type, cents, target, title, account] = template;
    const date = toIsoDate(month, day);
    if (day > lastDay || date > today) return [];

    const varies = type !== 'transfer' && !FIXED.has(target);
    const percent = varies ? 85 + ((seed * 37 + index * 53) % 31) : 100;
    const base = {
      id: `${date}-${index}`,
      date,
      amountCents: Math.round((cents * percent) / 100),
      title,
      account,
    };
    return type === 'transfer'
      ? [{ ...base, type, toAccount: target }]
      : [{ ...base, type, category: target }];
  });
}
