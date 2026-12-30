import type { Entry } from './entries';

export const ACCOUNT_TYPES = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank' },
  { value: 'card', label: 'Card' },
  { value: 'savings', label: 'Savings' },
  { value: 'other', label: 'Other' },
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number]['value'];

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /** Negative when money is owed, for example on a card. */
  startingBalanceCents: number;
  sortOrder: number;
  archived: boolean;
}

/** How much an entry adds to (or takes from) one account. */
export function entryEffect(entry: Entry, accountId: string): number {
  if (entry.type === 'transfer') {
    return (
      (entry.toAccountId === accountId ? entry.amountCents : 0) -
      (entry.accountId === accountId ? entry.amountCents : 0)
    );
  }
  if (entry.accountId !== accountId) return 0;
  return entry.type === 'income' ? entry.amountCents : -entry.amountCents;
}

export const accountBalance = (account: Account, entries: readonly Entry[]) =>
  entries.reduce(
    (balance, entry) => balance + entryEffect(entry, account.id),
    account.startingBalanceCents,
  );

/** Assets are the positive balances and liabilities the negative ones. */
export function summarizeBalances(balances: readonly number[]) {
  let assets = 0;
  let liabilities = 0;
  for (const balance of balances) {
    if (balance > 0) assets += balance;
    else liabilities += balance;
  }
  return { assets, liabilities, total: assets + liabilities };
}
