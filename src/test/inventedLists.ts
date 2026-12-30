import type { Account } from '../lib/accounts';
import type {
  Category,
  CategoryIconName,
  CategoryKind,
} from '../lib/categories';

function category(
  kind: CategoryKind,
  id: string,
  name: string,
  icon: CategoryIconName,
): Category {
  return { id, name, kind, icon, color: 'teal', sortOrder: 0, archived: false };
}

export const INVENTED_CATEGORIES: Category[] = [
  category('expense', 'rent', 'Rent', 'home'),
  category('expense', 'groceries', 'Groceries', 'basket'),
  category('expense', 'food-out', 'Food out', 'food'),
  category('expense', 'health-insurance', 'Health insurance', 'health'),
  category('expense', 'gym', 'Gym', 'gym'),
  category('expense', 'haircut', 'Haircut', 'scissors'),
  category('expense', 'mobile-plan', 'Mobile plan', 'phone'),
  category('expense', 'wifi', 'WiFi', 'wifi'),
  category('expense', 'subscriptions', 'Subscriptions', 'repeat'),
  category('expense', 'shopping', 'Shopping', 'bag'),
  category('expense', 'activities', 'Activities', 'ticket'),
  category('expense', 'other-expense', 'Other', 'other'),
  category('income', 'salary', 'Salary', 'money'),
  category('income', 'refund', 'Refund', 'refund'),
  category('income', 'gift', 'Gift', 'gift'),
  category('income', 'other-income', 'Other', 'other'),
];

function account(
  id: string,
  name: string,
  type: Account['type'],
  startingBalanceCents: number,
): Account {
  return {
    id,
    name,
    type,
    startingBalanceCents,
    sortOrder: 0,
    archived: false,
  };
}

export const INVENTED_ACCOUNTS: Account[] = [
  account('cash', 'Cash', 'cash', 8000),
  account('bank', 'Bank', 'bank', 150000),
  account('card', 'Card', 'card', -12000),
  account('savings', 'Savings', 'savings', 400000),
];
