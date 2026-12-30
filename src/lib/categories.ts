export const CATEGORY_ICONS = [
  'home',
  'basket',
  'food',
  'health',
  'gym',
  'scissors',
  'phone',
  'wifi',
  'repeat',
  'bag',
  'ticket',
  'money',
  'refund',
  'gift',
  'car',
  'travel',
  'book',
  'other',
] as const;

export const CATEGORY_COLORS = [
  'teal',
  'blue',
  'violet',
  'rose',
  'amber',
  'slate',
] as const;

export type CategoryIconName = (typeof CATEGORY_ICONS)[number];
export type CategoryColor = (typeof CATEGORY_COLORS)[number];
export type CategoryKind = 'expense' | 'income';

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: CategoryIconName;
  color: CategoryColor;
  sortOrder: number;
  archived: boolean;
}
