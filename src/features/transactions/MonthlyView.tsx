import { formatMonthName, type Month } from '../../lib/dates';
import type { Totals } from '../../lib/entries';
import { formatSignedEuro } from '../../lib/money';

interface MonthlyViewProps {
  months: { month: Month; totals: Totals }[];
  onOpenMonth: (month: Month) => void;
}

export function MonthlyView({ months, onOpenMonth }: MonthlyViewProps) {
  if (months.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line px-6 py-14 text-center font-semibold">
        No entries this year
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
      {months.map(({ month, totals }) => (
        <li key={month.month}>
          <button
            type="button"
            onClick={() => {
              onOpenMonth(month);
            }}
            className="grid w-full grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-1 px-4 py-3 text-left tabular-nums -outline-offset-2 hover:bg-brand-soft"
          >
            <span className="font-semibold">{formatMonthName(month)}</span>
            <span className="font-semibold">
              <span className="sr-only">Total </span>
              {formatSignedEuro(totals.total)}
            </span>
            <span className="col-span-2 flex flex-wrap justify-end gap-x-4 text-sm">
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
    </ul>
  );
}
