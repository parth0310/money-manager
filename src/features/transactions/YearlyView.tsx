import { formatMonthName, type Month } from '../../lib/dates';
import type { Totals } from '../../lib/entries';
import { formatSignedEuro } from '../../lib/money';

interface YearlyViewProps {
  months: { month: Month; totals: Totals }[];
  onOpenMonth: (month: Month) => void;
  /** Adds a last line with the result of the whole year. */
  finalLabel?: string;
}

export function YearlyView({
  months,
  onOpenMonth,
  finalLabel,
}: YearlyViewProps) {
  if (months.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line px-6 py-14 text-center font-semibold">
        No entries this year
      </p>
    );
  }
  const final = months.reduce((sum, { totals }) => sum + totals.total, 0);
  const largest = Math.max(
    1,
    ...months.map(({ totals }) => Math.abs(totals.total)),
  );

  return (
    <section aria-labelledby="month-contributions">
      <h3 id="month-contributions" className="px-1 pb-2 font-semibold">
        What each month added
      </h3>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
        {months.map(({ month, totals }) => (
          <li key={month.month}>
            <button
              type="button"
              onClick={() => {
                onOpenMonth(month);
              }}
              className="w-full space-y-2 px-4 py-3 text-left tabular-nums -outline-offset-2 hover:bg-brand-soft"
            >
              <span className="flex justify-between gap-3 font-semibold">
                <span>{formatMonthName(month)} </span>
                <span>
                  <span className="sr-only">total </span>
                  {formatSignedEuro(totals.total)}
                </span>
              </span>
              <span
                aria-hidden
                className="block h-2 overflow-hidden rounded-full bg-track"
              >
                <span
                  className={`block h-full rounded-full ${totals.total < 0 ? 'bg-expense' : 'bg-brand'}`}
                  style={{
                    width: `${(Math.abs(totals.total) / largest) * 100}%`,
                  }}
                />
              </span>
              <span className="flex flex-wrap justify-between gap-x-4 text-sm">
                <span className="text-income">
                  <span className="sr-only">Income </span>
                  {formatSignedEuro(totals.income)}
                </span>
                <span className="text-expense">
                  <span className="sr-only">Expenses </span>
                  {formatSignedEuro(-totals.expenses)}
                </span>
              </span>
            </button>
          </li>
        ))}
        {finalLabel && (
          <li className="flex flex-wrap items-baseline justify-between gap-x-3 bg-panel px-4 py-4 font-bold text-on-panel tabular-nums">
            <span>{finalLabel} </span>
            <span className="text-xl">{formatSignedEuro(final)}</span>
          </li>
        )}
      </ul>
    </section>
  );
}
