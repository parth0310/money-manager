import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { CategoryIcon } from '../../components/CategoryIcon';
import { EmptyState } from '../../components/states';
import { cardClass } from '../../components/styles';
import { Summary } from '../../components/Summary';
import { useBook } from '../../data/context';
import { budgetOverview, type BudgetLine } from '../../lib/budgets';
import type { Month } from '../../lib/dates';
import type { Entry } from '../../lib/entries';
import { formatEuro } from '../../lib/money';

const remaining = (cents: number) =>
  cents < 0 ? `${formatEuro(-cents)} over` : `${formatEuro(cents)} left`;

const rowClass =
  'flex min-h-16 items-center gap-3 px-3 py-3 -outline-offset-2 hover:bg-brand-soft sm:px-4';

function BudgetRow({ line, query }: { line: BudgetLine; query: string }) {
  const { category, limitCents, usedCents, leftCents } = line;
  const width = Math.min(100, (usedCents / limitCents) * 100);
  return (
    <li>
      <Link to={`/stats/budget/${category.id}${query}`} className={rowClass}>
        <CategoryIcon icon={category.icon} color={category.color} />
        <span className="min-w-0 flex-1 space-y-1.5 tabular-nums">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium">{category.name} </span>
            <span
              className={`font-semibold ${leftCents < 0 ? 'text-expense' : ''}`}
            >
              {remaining(leftCents)}{' '}
            </span>
          </span>
          <span
            aria-hidden
            className="block h-2 overflow-hidden rounded-full bg-track"
          >
            <span
              className={`block h-full rounded-full ${leftCents < 0 ? 'bg-expense' : 'bg-brand'}`}
              style={{ width: `${width}%` }}
            />
          </span>
          <span className="block text-sm text-ink-muted">
            {formatEuro(usedCents)} of {formatEuro(limitCents)} used
          </span>
        </span>
      </Link>
    </li>
  );
}

export function BudgetView(props: {
  entries: Entry[];
  month: Month;
  query: string;
}) {
  const { entries, month, query } = props;
  const { budgets, categories } = useBook();
  const overview = budgetOverview(budgets, categories, entries, month);
  const { lines, withoutLimit, limitCents, usedCents, leftCents } = overview;

  return (
    <>
      {lines.length === 0 ? (
        <EmptyState title="No budget yet">
          Choose a category below and set how much you want to spend each month.
        </EmptyState>
      ) : (
        <>
          <Summary
            label={leftCents < 0 ? 'Over budget' : 'Left to spend'}
            value={formatEuro(Math.abs(leftCents))}
            details={[
              { label: 'Budget', value: formatEuro(limitCents) },
              { label: 'Used', value: formatEuro(usedCents) },
            ]}
          />
          <section aria-label="Budgets">
            <ul className={cardClass}>
              {lines.map((line) => (
                <BudgetRow key={line.category.id} line={line} query={query} />
              ))}
            </ul>
          </section>
        </>
      )}
      {withoutLimit.length > 0 && (
        <section aria-labelledby="without-limit">
          <h2 id="without-limit" className="px-1 pt-2 pb-2 font-semibold">
            Without a limit
          </h2>
          <ul className={cardClass}>
            {withoutLimit.map(({ id, name, icon, color }) => (
              <li key={id}>
                <Link to={`/stats/budget/${id}${query}`} className={rowClass}>
                  <CategoryIcon icon={icon} color={color} />
                  <span className="min-w-0 flex-1 font-medium">{name} </span>
                  <span className="text-sm font-semibold text-brand">
                    Set limit
                  </span>
                  <ChevronRight
                    aria-hidden
                    size={20}
                    className="text-ink-muted"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
