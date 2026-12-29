import { useQueryState } from '../../components/useQueryState';
import { useDemo } from '../../demo/store';
import { formatMonthName, formatRange, monthOf } from '../../lib/dates';
import { getRange, shiftPeriod, shiftRange } from '../../lib/stats';

export const PERIODS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'custom', label: 'Custom' },
] as const;

/** The period chosen on the Stats screens, stored in the address. */
export function useStatsPeriod() {
  const { today } = useDemo();
  const { params, setQuery, oneOf, dateOr } = useQueryState();
  const period = oneOf(
    'period',
    PERIODS.map(({ value }) => value),
    'month',
  );
  const kind = oneOf('type', ['expense', 'income'], 'expense');
  const date = dateOr('date', today);
  const month = monthOf(date);

  const common = { kind, setQuery, query: `?${params.toString()}` };

  if (period === 'custom') {
    const start = dateOr('from', getRange('month', today).from);
    const end = dateOr('to', today);
    const range =
      start <= end ? { from: start, to: end } : { from: end, to: start };
    return {
      ...common,
      period,
      range,
      unit: 'range' as const,
      title: formatRange(range.from, range.to),
      step: (count: number) => {
        setQuery({ ...shiftRange(range, count) });
      },
    };
  }

  const range = getRange(period, date);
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
    step: (count: number) => {
      setQuery({ date: shiftPeriod(period, date, count) });
    },
  };
}
