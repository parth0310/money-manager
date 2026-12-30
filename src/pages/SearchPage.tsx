import { useState } from 'react';
import { Field } from '../components/Field';
import { PageHeader } from '../components/PageHeader';
import { inputClass, selectClass, secondaryButton } from '../components/styles';
import { useBook } from '../data/context';
import { EntryList } from '../features/entries/EntryList';
import {
  filterEntries,
  NO_FILTERS,
  sumEntries,
  type EntryFilters,
  type EntryType,
} from '../lib/entries';
import { formatSignedEuro, parseEuro, toAmountInput } from '../lib/money';

function AmountFilter(props: {
  label: string;
  cents: number | null;
  onChange: (cents: number | null) => void;
}) {
  const { label, cents, onChange } = props;
  const [text, setText] = useState(cents === null ? '' : toAmountInput(cents));
  const isInvalid = text.trim() !== '' && parseEuro(text) === null;
  return (
    <Field label={label} error={isInvalid ? 'For example 12,50' : undefined}>
      {(field) => (
        <input
          {...field}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            onChange(parseEuro(event.target.value));
          }}
          className={inputClass}
        />
      )}
    </Field>
  );
}

export function SearchPage() {
  const { entries, categories, accounts, filters, setFilters } = useBook();
  const [resetCount, setResetCount] = useState(0);
  const isActive = Object.values(filters).some(
    (value) => value !== '' && value !== null,
  );
  const results = isActive ? filterEntries(entries, filters) : [];
  const change = (changes: Partial<EntryFilters>) => {
    setFilters({ ...filters, ...changes });
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Search" backTo="/" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div key={resetCount} className="space-y-4">
          <Field label="Title or note">
            {(field) => (
              <input
                {...field}
                type="search"
                autoComplete="off"
                value={filters.text}
                onChange={(event) => {
                  change({ text: event.target.value });
                }}
                className={inputClass}
              />
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3 lg:gap-4">
            <Field label="Type">
              {(field) => (
                <select
                  {...field}
                  value={filters.type}
                  onChange={(event) => {
                    change({ type: event.target.value as EntryType | '' });
                  }}
                  className={selectClass}
                >
                  <option value="">All</option>
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                  <option value="transfer">Transfer</option>
                </select>
              )}
            </Field>
            <Field label="Account">
              {(field) => (
                <select
                  {...field}
                  value={filters.accountId}
                  onChange={(event) => {
                    change({ accountId: event.target.value });
                  }}
                  className={selectClass}
                >
                  <option value="">All</option>
                  {accounts.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <div className="col-span-2">
              <Field label="Category">
                {(field) => (
                  <select
                    {...field}
                    value={filters.categoryId}
                    onChange={(event) => {
                      change({ categoryId: event.target.value });
                    }}
                    className={selectClass}
                  >
                    <option value="">All</option>
                    {(['expense', 'income'] as const).map((kind) => (
                      <optgroup
                        key={kind}
                        label={kind === 'expense' ? 'Expenses' : 'Income'}
                      >
                        {categories
                          .filter((category) => category.kind === kind)
                          .map(({ id, name }) => (
                            <option key={id} value={id}>
                              {name}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <AmountFilter
              label="From (€)"
              cents={filters.minCents}
              onChange={(minCents) => {
                change({ minCents });
              }}
            />
            <AmountFilter
              label="Up to (€)"
              cents={filters.maxCents}
              onChange={(maxCents) => {
                change({ maxCents });
              }}
            />
          </div>
          {isActive && (
            <button
              type="button"
              className={`${secondaryButton} w-full`}
              onClick={() => {
                setFilters(NO_FILTERS);
                setResetCount(resetCount + 1);
              }}
            >
              Clear all
            </button>
          )}
        </div>

        <div className="space-y-4">
          <p role="status" className="px-1 text-ink-muted tabular-nums">
            {isActive
              ? `${results.length} ${results.length === 1 ? 'entry' : 'entries'}, total ${formatSignedEuro(sumEntries(results).total)}`
              : 'Search all your entries, or choose a filter.'}
          </p>
          {isActive && (
            <EntryList
              key={JSON.stringify(filters)}
              entries={results}
              heading="month"
              emptyTitle="Nothing found"
              emptyText="Try another word, or remove a filter."
            />
          )}
        </div>
      </div>
    </div>
  );
}
