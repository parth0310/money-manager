import { useQueryState } from '../../components/useQueryState';
import { useBook } from '../../data/context';
import { formatMonthName, formatRange } from '../../lib/dates';
import {
  getRange,
  monthContaining,
  shiftPeriod,
  shiftRange,
} from '../../lib/periods';

export const PERIODS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'custom', label: 'Custom' },
] as const;

/** The period chosen on the Stats screens, stored in the address. */
export function useStatsPeriod() {
  const { today, monthStartDay } = useBook();
  const { params, setQuery, oneOf, dateOr } = useQueryState();
  const period = oneOf(
    'period',
    PERIODS.map(({ value }) => value),
    'month',
  );
  const chosen = oneOf('type', ['expense', 'income', 'budget'], 'expense');
  // A budget is always for one month.
  const kind = chosen === 'budget' && period !== 'month' ? 'expense' : chosen;
  const date = dateOr('date', today);
  const month = monthContaining(date, monthStartDay);

  const common = { month, kind, setQuery, query: `?${params.toString()}` };

  if (period === 'custom') {
    const start = dateOr('from', getRange('month', today, monthStartDay).from);
    const end = dateOr('to', today);
    const range =
      start <= end ? { from: start, to: end } : { from: end, to: start };
    return {
      ...common,
      period,
      range,
      unit: 'range' as const,
      title: formatRange(range.from, range.to),
      detail: undefined,
      step: (count: number) => {
        setQuery({ ...shiftRange(range, count) });
      },
    };
  }

  const range = getRange(period, date, monthStartDay);
  const titles = {
    week: formatRange(range.from, range.to),
    month: `${formatMonthName(month)} ${month.year}`,
    year: String(month.year),
  };
  return {
    ...common,
    period,
    range,
    unit: period,
    title: titles[period],
    detail:
      monthStartDay > 1 && period !== 'week'
        ? formatRange(range.from, range.to)
        : undefined,
    step: (count: number) => {
      setQuery({ date: shiftPeriod(period, date, count, monthStartDay) });
    },
  };
}
