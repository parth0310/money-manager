import {
  Banknote,
  CreditCard,
  Landmark,
  PiggyBank,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { AccountType } from '../../lib/accounts';

const ICONS: Record<AccountType, LucideIcon> = {
  cash: Banknote,
  bank: Landmark,
  card: CreditCard,
  savings: PiggyBank,
  other: Wallet,
};

export function AccountIcon({ type }: { type: AccountType }) {
  const Icon = ICONS[type];
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
      <Icon aria-hidden size={20} strokeWidth={1.75} />
    </span>
  );
}
