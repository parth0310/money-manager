import { useState } from 'react';
import { Field } from '../components/Field';
import { FileCard } from '../components/FileCard';
import { FormError } from '../components/FormError';
import { PageHeader } from '../components/PageHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import { inputClass, selectClass, primaryButton } from '../components/styles';
import { useBook } from '../data/context';
import { toCsv } from '../features/export/csv';
import {
  allTables,
  chooseEntries,
  entryTable,
} from '../features/export/tables';
import { getRange } from '../lib/periods';

export function ExportPage() {
  const { today, entries, accounts, categories, monthStartDay } = useBook();
  const [format, setFormat] = useState<'excel' | 'csv'>('excel');
  const [range, setRange] = useState(() =>
    getRange('year', today, monthStartDay),
  );
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const choice = { ...range, accountId, categoryId };
  const key = JSON.stringify([format, choice]);
  // Belongs to one choice, so changing anything takes the old file away.
  const [result, setResult] = useState<{ key: string; file: File }>();
  const file = result?.key === key ? result.file : undefined;

  const isBackwards = range.from > range.to;
  const count = chooseEntries(entries, choice).length;

  async function createFile() {
    setIsBusy(true);
    setProblem('');
    try {
      const data = { entries, accounts, categories, monthStartDay };
      const name = `pfennig-${range.from}-to-${range.to}`;
      if (format === 'csv') {
        const type = 'text/csv';
        const csv = toCsv(entryTable(data, choice));
        setResult({ key, file: new File([csv], `${name}.csv`, { type }) });
      } else {
        // Loaded only here, because nothing else needs it.
        const { toExcel } = await import('../features/export/excel');
        const type =
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        const workbook = await toExcel(allTables(data, choice));
        setResult({
          key,
          file: new File([workbook], `${name}.xlsx`, { type }),
        });
      }
    } catch {
      setProblem('The file could not be created. Try again.');
    }
    setIsBusy(false);
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader title="Export" backTo="/more" />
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
      <FormError message={problem} />
      {file ? (
        <FileCard key={file.name} file={file} />
      ) : (
        <button
          type="button"
          disabled={count === 0 || isBusy}
          className={`${primaryButton} w-full`}
          onClick={() => {
            void createFile();
          }}
        >
          {createLabel(count, isBusy)}
        </button>
      )}
    </div>
  );
}

function createLabel(count: number, isBusy: boolean): string {
  if (isBusy) return 'Creating…';
  if (count === 0) return 'No entries to export';
  return `Create file with ${count} ${count === 1 ? 'entry' : 'entries'}`;
}
