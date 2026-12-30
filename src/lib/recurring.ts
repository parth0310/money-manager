import {
  addDays,
  addMonths,
  dayOf,
  daysInMonth,
  monthOf,
  toIsoDate,
  type IsoDate,
} from './dates';
import type { Template } from './entries';

export type { Template };
export type Bookmark = Template & { id: string };

export const FREQUENCIES = ['weekly', 'monthly', 'yearly'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const FREQUENCY_NAMES: Record<Frequency, string> = {
  weekly: 'Every week',
  monthly: 'Every month',
  yearly: 'Every year',
};

export type Rule = Template & {
  id: string;
  frequency: Frequency;
  /** All dates are counted from here. */
  startDate: IsoDate;
  /** The next entry that will be created. */
  nextDate: IsoDate;
  endDate: IsoDate | null;
  paused: boolean;
};

/**
 * The first date on or after the given day. The database has the same rule in
 * next_occurrence(): in a month that is too short, the last day is used.
 */
export function occurrenceFrom(
  start: IsoDate,
  frequency: Frequency,
  day: IsoDate,
): IsoDate {
  if (day <= start) return start;
  if (frequency === 'weekly') {
    const days = (Date.parse(day) - Date.parse(start)) / 86_400_000;
    return addDays(start, Math.ceil(days / 7) * 7);
  }
  const [from, to] = [monthOf(start), monthOf(day)];
  const step = frequency === 'monthly' ? 1 : 12;
  const at = (count: number) => {
    const month = addMonths(from, count);
    return toIsoDate(month, Math.min(dayOf(start), daysInMonth(month)));
  };
  const count =
    (to.year - from.year) * 12 +
    (frequency === 'monthly' ? to.month - from.month : 0);
  return at(count) >= day ? at(count) : at(count + step);
}

export type RuleStatus = 'active' | 'paused' | 'ended';

export function ruleStatus({ paused, nextDate, endDate }: Rule): RuleStatus {
  if (endDate && nextDate > endDate) return 'ended';
  return paused ? 'paused' : 'active';
}

/** Days that passed during a pause are skipped, not filled in later. */
export const setPaused = (
  rule: Rule,
  paused: boolean,
  today: IsoDate,
): Rule => ({
  ...rule,
  paused,
  nextDate:
    paused || rule.nextDate >= today
      ? rule.nextDate
      : occurrenceFrom(rule.startDate, rule.frequency, today),
});
