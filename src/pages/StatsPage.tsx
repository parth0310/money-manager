import { Link } from 'react-router';
import { CategoryIcon } from '../components/CategoryIcon';
import { Field } from '../components/Field';
import { PeriodNav } from '../components/PeriodNav';
import { SegmentedControl } from '../components/SegmentedControl';
import { EmptyState } from '../components/states';
import { cardClass, inputClass } from '../components/styles';
import { Summary } from '../components/Summary';
import { useBook } from '../data/context';
import { PERIODS, useStatsPeriod } from '../features/stats/useStatsPeriod';
import { inRange, sumEntries } from '../lib/entries';
import { formatEuro } from '../lib/money';
import { categoryShares } from '../lib/stats';

const KINDS = [
  { value: 'expense', label: 'Expenses' },
  { value: 'income', label: 'Income' },
] as const;

export function StatsPage() {
  const book = useBook();
  const stats = useStatsPeriod();
  const { kind, range, setQuery } = stats;

  const entries = inRange(book.entries, range);
  const totals = sumEntries(entries);
  const shares = categoryShares(entries, kind);
  const largest = shares[0]?.cents ?? 1;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="sr-only">Stats</h1>
      <div className="space-y-2 pt-2">
        <div className="flex">
          <PeriodNav
            title={stats.title}
            detail={stats.detail}
            unit={stats.unit}
            onStep={stats.step}
          />
        </div>
        <SegmentedControl
          label="Period"
          options={PERIODS}
          value={stats.period}
          onChange={(period) => {
            setQuery({ period });
          }}
        />
        {stats.period === 'custom' && (
          <div className="grid gap-3 pt-2 min-[360px]:grid-cols-2">
            {(['from', 'to'] as const).map((edge) => (
              <Field key={edge} label={edge === 'from' ? 'From' : 'To'}>
                {(field) => (
                  <input
                    {...field}
                    type="date"
                    value={range[edge]}
                    onChange={(event) => {
                      if (event.target.value) {
                        setQuery({ ...range, [edge]: event.target.value });
                      }
                    }}
                    className={inputClass}
                  />
                )}
              </Field>
            ))}
          </div>
        )}
      </div>

      <SegmentedControl
        label="Show"
        options={KINDS}
        value={kind}
        onChange={(type) => {
          setQuery({ type });
        }}
      />
      <Summary
        label={kind === 'expense' ? 'Total expenses' : 'Total income'}
        value={formatEuro(kind === 'expense' ? totals.expenses : totals.income)}
      />

      {shares.length === 0 ? (
        <EmptyState
          title={
            kind === 'expense'
              ? 'No expenses in this period'
              : 'No income in this period'
          }
        >
          Use the arrows to look at another period.
        </EmptyState>
      ) : (
        <section aria-labelledby="by-category">
          <h2 id="by-category" className="px-1 pt-2 pb-2 font-semibold">
            By category
          </h2>
          <ul className={cardClass}>
            {shares.map(({ categoryId, cents, percent }) => {
              const category = book.categories.find(
                ({ id }) => id === categoryId,
              );
              return (
                <li key={categoryId}>
                  <Link
                    to={`/stats/${categoryId}${stats.query}`}
                    className="flex items-center gap-3 px-3 py-3 -outline-offset-2 hover:bg-brand-soft sm:px-4"
                  >
                    <CategoryIcon
                      icon={category?.icon ?? 'other'}
                      color={category?.color}
                    />
                    <span className="min-w-0 flex-1 space-y-1.5">
                      <span className="flex items-baseline gap-2 tabular-nums">
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {category?.name ?? 'No category'}{' '}
                        </span>
                        <span className="font-semibold whitespace-nowrap">
                          {formatEuro(cents)}{' '}
                        </span>
                        <span className="w-10 text-right text-sm text-ink-muted">
                          {percent === 0 ? '<1' : percent} %
                        </span>
                      </span>
                      <span aria-hidden className="block h-2 bg-track">
                        <span
                          className="block h-full min-w-0.5 rounded-r-sm bg-brand"
                          style={{ width: `${(cents / largest) * 100}%` }}
                        />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
