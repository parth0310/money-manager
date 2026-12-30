import { useFormContext, useWatch } from 'react-hook-form';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Field } from '../../components/Field';
import { SegmentedControl } from '../../components/SegmentedControl';
import { inputClass, selectClass } from '../../components/styles';
import { useBook } from '../../data/context';
import type { Template } from '../../lib/entries';
import { formatEuro, parseEuro } from '../../lib/money';
import { formatMediumDate } from '../../lib/dates';
import type { EntryFormValues } from './entryForm';

const TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
] as const;

function ImportedDetails(props: {
  cents: number;
  date: string;
  title: string;
}) {
  const { cents, date, title } = props;
  return (
    <div className="rounded-2xl bg-panel p-5 text-on-panel">
      <p className="text-sm text-on-panel-muted">Your share, from Splitwise</p>
      <p className="text-3xl font-bold tabular-nums">{formatEuro(cents)}</p>
      <p className="pt-2 font-semibold wrap-anywhere">
        {title || 'No description'}
      </p>
      <p className="text-sm text-on-panel-muted">{formatMediumDate(date)}</p>
    </div>
  );
}

/** The fields shared by entries and repeating entries. */
export function EntryFields(props: {
  /** What is being edited. Its archived account or category stays available. */
  saved: Template | undefined;
  dateLabel: string;
  /** Splitwise decides amount, date and title, so they are only shown. */
  isImported?: boolean;
}) {
  const { saved, dateLabel, isImported = false } = props;
  const book = useBook();
  const {
    register,
    setValue,
    clearErrors,
    control,
    formState: { errors },
  } = useFormContext<EntryFormValues>();
  const [type, amount, date, title] = useWatch({
    control,
    name: ['type', 'amount', 'date', 'title'],
  });

  const cents = parseEuro(amount);
  const categories = book.categories.filter(
    (category) =>
      category.kind === type &&
      (!category.archived ||
        (saved?.type !== 'transfer' && category.id === saved?.categoryId)),
  );
  const accounts = book.accounts.filter(
    ({ id, archived }) =>
      !archived ||
      id === saved?.accountId ||
      (saved?.type === 'transfer' && id === saved.toAccountId),
  );
  const accountOptions = accounts.map(({ id, name }) => (
    <option key={id} value={id}>
      {name}
    </option>
  ));

  return (
    <>
      {isImported ? (
        <ImportedDetails cents={cents ?? 0} date={date} title={title} />
      ) : (
        <>
          <SegmentedControl
            label="Type"
            options={TYPES}
            value={type}
            onChange={(next) => {
              setValue('type', next);
              setValue('categoryId', '');
              clearErrors();
            }}
          />

          <Field
            label="Amount in euros"
            error={errors.amount?.message}
            hint={cents ? `Saved as ${formatEuro(cents)}` : 'For example 12,50'}
          >
            {(field) => (
              <input
                {...field}
                {...register('amount')}
                inputMode="decimal"
                autoComplete="off"
                autoFocus={!saved}
                placeholder="0,00"
                className={`${inputClass} py-3 text-3xl font-bold tabular-nums`}
              />
            )}
          </Field>
        </>
      )}

      {type !== 'transfer' && (
        <fieldset aria-describedby="category-error">
          <legend className="pb-1.5 text-sm font-medium">Category</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {categories.map((category) => (
              <label
                key={category.id}
                className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-line bg-card px-1 py-2 text-center text-xs leading-tight font-medium hover:bg-brand-soft has-checked:border-brand has-checked:bg-brand-soft has-checked:ring-1 has-checked:ring-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
              >
                <input
                  type="radio"
                  value={category.id}
                  {...register('categoryId')}
                  className="sr-only"
                />
                <CategoryIcon icon={category.icon} color={category.color} />
                {category.name}
              </label>
            ))}
          </div>
          {categories.length === 0 && (
            <p className="text-ink-muted">
              There is no category yet. Add one under More, then Categories.
            </p>
          )}
          <p
            id="category-error"
            className="pt-1.5 text-sm font-medium text-expense empty:hidden"
          >
            {errors.categoryId?.message}
          </p>
        </fieldset>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={type === 'transfer' ? 'From account' : 'Account'}
          error={errors.accountId?.message}
        >
          {(field) => (
            <select
              {...field}
              {...register('accountId')}
              className={selectClass}
            >
              {accountOptions}
            </select>
          )}
        </Field>
        {type === 'transfer' && (
          <Field label="To account" error={errors.toAccountId?.message}>
            {(field) => (
              <select
                {...field}
                {...register('toAccountId')}
                className={selectClass}
              >
                <option value="">Choose an account</option>
                {accountOptions}
              </select>
            )}
          </Field>
        )}
        {!isImported && (
          <Field label={dateLabel} error={errors.date?.message}>
            {(field) => (
              <input
                {...field}
                {...register('date')}
                type="date"
                className={inputClass}
              />
            )}
          </Field>
        )}
      </div>

      {!isImported && (
        <Field label="Title (optional)" error={errors.title?.message}>
          {(field) => (
            <input
              {...field}
              {...register('title')}
              autoComplete="off"
              className={inputClass}
            />
          )}
        </Field>
      )}
      <Field label="Note (optional)" error={errors.note?.message}>
        {(field) => (
          <textarea
            {...field}
            {...register('note')}
            rows={2}
            className={`${inputClass} py-3`}
          />
        )}
      </Field>
    </>
  );
}
