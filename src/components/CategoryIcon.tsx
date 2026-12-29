import {
  ArrowLeftRight,
  Banknote,
  CircleEllipsis,
  Dumbbell,
  Gift,
  HeartPulse,
  House,
  Repeat,
  Scissors,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Ticket,
  Undo2,
  Utensils,
  Wifi,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Partial<Record<string, LucideIcon>> = {
  Rent: House,
  Groceries: ShoppingBasket,
  'Food out': Utensils,
  'Health insurance': HeartPulse,
  Gym: Dumbbell,
  Haircut: Scissors,
  'Mobile plan': Smartphone,
  WiFi: Wifi,
  Subscriptions: Repeat,
  Shopping: ShoppingBag,
  Activities: Ticket,
  Salary: Banknote,
  Refund: Undo2,
  Gift: Gift,
  Transfer: ArrowLeftRight,
};

export function CategoryIcon({ name }: { name: string }) {
  const Icon = ICONS[name] ?? CircleEllipsis;
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
      <Icon aria-hidden size={20} strokeWidth={1.75} />
    </span>
  );
}
