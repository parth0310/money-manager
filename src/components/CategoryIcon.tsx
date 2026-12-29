import {
  ArrowLeftRight,
  Banknote,
  BookOpen,
  Car,
  CircleEllipsis,
  Dumbbell,
  Gift,
  HeartPulse,
  House,
  Plane,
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
import type { CategoryColor, CategoryIconName } from '../lib/categories';

const ICONS: Record<CategoryIconName | 'transfer', LucideIcon> = {
  home: House,
  basket: ShoppingBasket,
  food: Utensils,
  health: HeartPulse,
  gym: Dumbbell,
  scissors: Scissors,
  phone: Smartphone,
  wifi: Wifi,
  repeat: Repeat,
  bag: ShoppingBag,
  ticket: Ticket,
  money: Banknote,
  refund: Undo2,
  gift: Gift,
  car: Car,
  travel: Plane,
  book: BookOpen,
  other: CircleEllipsis,
  transfer: ArrowLeftRight,
};

const COLORS: Record<CategoryColor, string> = {
  teal: 'bg-brand-soft text-brand',
  blue: 'bg-cat-blue/12 text-cat-blue',
  violet: 'bg-cat-violet/12 text-cat-violet',
  rose: 'bg-cat-rose/12 text-cat-rose',
  amber: 'bg-cat-amber/12 text-cat-amber',
  slate: 'bg-cat-slate/12 text-cat-slate',
};

interface CategoryIconProps {
  icon: CategoryIconName | 'transfer';
  color?: CategoryColor;
}

export function CategoryIcon({ icon, color = 'teal' }: CategoryIconProps) {
  const Icon = ICONS[icon];
  return (
    <span
      className={`grid size-10 shrink-0 place-items-center rounded-xl ${COLORS[color]}`}
    >
      <Icon aria-hidden size={20} strokeWidth={1.75} />
    </span>
  );
}
