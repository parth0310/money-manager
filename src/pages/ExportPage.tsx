import { useState } from 'react';
import { Field } from '../components/Field';
import { PageHeader } from '../components/PageHeader';
import { PreviewNote } from '../components/PreviewNote';
import { SegmentedControl } from '../components/SegmentedControl';
import { inputClass, selectClass, primaryButton } from '../components/styles';
import { useToast } from '../components/Toast';
import { useBook } from '../data/context';
import { filterEntries, inRange, NO_FILTERS } from '../lib/entries';
import { getRange } from '../lib/periods';

export function ExportPage() {
  const { today, entries, accounts, categories } = useBook();
  const showToast = useToast();
  const [format, setFormat] = useState<'excel' | 'csv'>('excel');
  const [range, setRange] = useState(() => getRange('year', today, 1));
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const isBackwards = range.from > range.to;
  const count = filterEntries(inRange(entries, range), {
    ...NO_FILTERS,
    accountId,
    categoryId,
  }).length;

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader title="Export" backTo="/more" />
      <PreviewNote />
      <SegmentedControl
        label="File type"
        options={[
          { value: 'excel', label: 'Excel' },
          { value: 'csv', label: 'CSV' },
        ]}
        value={format}
        onChange={setFormat}
      />
      <p className="px-1 text-ink-muted">
        {format === 'excel'
          ? 'One workbook with entries, a monthly summary, categories and accounts.'
          : 'One simple table of entries that German Excel can open.'}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {(['from', 'to'] as const).map((edge) => (
          <Field
            key={edge}
            label={edge === 'from' ? 'From' : 'To'}
            error={
              edge === 'to' && isBackwards
                ? 'Choose a date after the first one'
                : undefined
            }
          >
            {(field) => (
              <input
                {...field}
                type="date"
                value={range[edge]}
                onChange={(event) => {
                  if (event.target.value) {
                    setRange({ ...range, [edge]: event.target.value });
                  }
                }}
                className={inputClass}
              />
            )}
          </Field>
        ))}
        <Field label="Account">
          {(field) => (
            <select
              {...field}
              value={accountId}
              onChange={(event) => {
                setAccountId(event.target.value);
              }}
              className={selectClass}
            >
              <option value="">All accounts</option>
              {accounts.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Category">
          {(field) => (
            <select
              {...field}
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
              }}
              className={selectClass}
            >
              <option value="">All categories</option>
              {categories.map(({ id, name, kind }) => (
                <option key={id} value={id}>
                  {name === 'Other' ? `Other (${kind})` : name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <button
        type="button"
        className={`${primaryButton} w-full`}
        onClick={() => {
          showToast(
            count === 0
              ? 'There are no entries to export'
              : 'Preview only: exporting arrives in Phase 4',
          );
        }}
      >
        Export {count} {count === 1 ? 'entry' : 'entries'}
      </button>
    </div>
  );
}
