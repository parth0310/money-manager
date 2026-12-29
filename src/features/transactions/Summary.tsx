import type { Totals } from '../../lib/entries';
import { formatSignedEuro } from '../../lib/money';

interface SummaryProps {
  label: string;
  totals: Totals;
}

export function Summary({ label, totals }: SummaryProps) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-2xl bg-panel p-5 text-on-panel tabular-nums">
      <div className="col-span-2">
        <dt className="text-sm text-on-panel-muted">{label}</dt>
        <dd className="text-4xl font-bold tracking-tight">
          {formatSignedEuro(totals.total)}
        </dd>
      </div>
      <div className="lg:col-span-2">
        <dt className="text-sm text-on-panel-muted">Income</dt>
        <dd className="font-semibold">{formatSignedEuro(totals.income)}</dd>
      </div>
      <div className="lg:col-span-2">
        <dt className="text-sm text-on-panel-muted">Expenses</dt>
        <dd className="font-semibold">{formatSignedEuro(-totals.expenses)}</dd>
      </div>
    </dl>
  );
}
