import { formatMonthName, formatShortMonth, type Month } from '../../lib/dates';
import { formatCompactEuro, formatEuro } from '../../lib/money';

interface TrendChartProps {
  title: string;
  months: { month: Month; cents: number }[];
}

/** Every bar carries its own value, so the chart needs no axis or tooltip. */
export function TrendChart({ title, months }: TrendChartProps) {
  const largest = Math.max(1, ...months.map(({ cents }) => cents));
  return (
    <section aria-labelledby="trend-title">
      <h2 id="trend-title" className="px-1 pb-2 font-semibold">
        {title}
      </h2>
      <ul className="grid grid-cols-6 rounded-2xl border border-line bg-card px-2 pt-4 pb-3 tabular-nums">
        {months.map(({ month, cents }) => (
          <li key={month.month} className="text-center">
            <span className="sr-only">
              {formatMonthName(month)} {month.year}: {formatEuro(cents)}
            </span>
            <span
              aria-hidden
              className="flex h-36 flex-col items-center justify-end gap-1 border-b border-control"
            >
              <span className="text-xs">
                {formatCompactEuro(cents).replace('+', '') || '0'}
              </span>
              <span
                className="block w-6 rounded-t-sm bg-brand"
                style={{ height: `${(cents / largest) * 80}%` }}
              />
            </span>
            <span aria-hidden className="block pt-1.5 text-xs text-ink-muted">
              {formatShortMonth(month)}
            </span>
          </li>
        ))}
      </ul>
      <p className="px-1 pt-2 text-sm text-ink-muted">Rounded to whole euros</p>
    </section>
  );
}
