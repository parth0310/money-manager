import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useParams, useSearchParams } from 'react-router';
import { CategoryIcon } from '../components/CategoryIcon';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { PageHeader } from '../components/PageHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import { EmptyState } from '../components/states';
import {
  dangerButton,
  inputClass,
  selectClass,
  primaryButton,
} from '../components/styles';
import { useToast } from '../components/Toast';
import { useGoBack } from '../components/useGoBack';
import { useBook } from '../data/context';
import { submitLabel, useAction } from '../data/useAction';
import {
  entrySchema,
  toEntry,
  toFormValues,
  type EntryFormValues,
} from '../features/entries/entryForm';
import type { Entry } from '../lib/entries';
import { formatEuro, parseEuro } from '../lib/money';

const TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
] as const;

export function EntryPage() {
  const { id } = useParams();
  return <EntryById key={id ?? 'new'} id={id} />;
}

function EntryById({ id }: { id: string | undefined }) {
  const { entries, accounts } = useBook();
  // Kept while editing, so a refresh in the background cannot close the form.
  const [entry] = useState(() => entries.find((item) => item.id === id));

  if (id && !entry) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Edit entry" backTo="/" />
        <EmptyState title="This entry no longer exists" />
      </div>
    );
  }
  if (!entry && accounts.every(({ archived }) => archived)) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <PageHeader title="Add entry" backTo="/" />
        <EmptyState title="Add an account first">
          Every entry belongs to an account, such as your bank or cash.
        </EmptyState>
        <Link to="/accounts/new" className={`${primaryButton} w-full`}>
          Add account
        </Link>
      </div>
    );
  }
  return <EntryForm entry={entry} />;
}

function EntryForm({ entry }: { entry?: Entry }) {
  const book = useBook();
  const showToast = useToast();
  const goBack = useGoBack('/');
  const [params] = useSearchParams();
  const [isDeleting, setIsDeleting] = useState(false);
  // Stays the same when saving is repeated, so there is never a duplicate.
  const [id] = useState(() => entry?.id ?? crypto.randomUUID());
  const { run, runQuietly, isBusy, isBlocked, problem } = useAction();

  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    control,
    formState: { errors },
  } = useForm<EntryFormValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: entry
      ? toFormValues(entry)
      : {
          type: 'expense',
          amount: '',
          date: params.get('date') ?? book.today,
          categoryId: '',
          accountId: params.get('account') ?? book.lastAccountId,
          toAccountId: '',
          title: '',
          note: '',
        },
  });
  const [type, amount] = useWatch({ control, name: ['type', 'amount'] });

  const cents = parseEuro(amount);
  const categories = book.categories.filter(
    (category) =>
      category.kind === type &&
      (!category.archived ||
        (entry?.type !== 'transfer' && category.id === entry?.categoryId)),
  );
  const accounts = book.accounts.filter(
    ({ id, archived }) =>
      !archived ||
      id === entry?.accountId ||
      (entry?.type === 'transfer' && id === entry.toAccountId),
  );
  const accountOptions = accounts.map(({ id, name }) => (
    <option key={id} value={id}>
      {name}
    </option>
  ));

  const save = handleSubmit(async (values) => {
    if (!(await run(() => book.saveEntry(toEntry(id, values))))) return;
    void book.rememberAccount(values.accountId);
    showToast(entry ? 'Changes saved' : 'Entry added');
    goBack();
  });

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title={entry ? 'Edit entry' : 'Add entry'} backTo="/" />
      <form
        noValidate
        className="space-y-5 pt-1"
        onSubmit={(event) => {
          void save(event);
        }}
      >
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
              autoFocus={!entry}
              placeholder="0,00"
              className={`${inputClass} py-3 text-3xl font-bold tabular-nums`}
            />
          )}
        </Field>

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
          <Field label="Date" error={errors.date?.message}>
            {(field) => (
              <input
                {...field}
                {...register('date')}
                type="date"
                className={inputClass}
              />
            )}
          </Field>
        </div>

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

        <FormError message={problem} />
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="submit"
            disabled={isBlocked}
            className={`${primaryButton} sm:flex-1`}
          >
            {submitLabel(entry ? 'Save changes' : 'Add entry', isBusy, problem)}
          </button>
          {entry && (
            <button
              type="button"
              disabled={isBlocked}
              className={dangerButton}
              onClick={() => {
                setIsDeleting(true);
              }}
            >
              Delete entry
            </button>
          )}
        </div>
      </form>

      {entry && (
        <ConfirmDialog
          open={isDeleting}
          title="Delete this entry?"
          text="You can undo this for a few seconds afterwards."
          confirmLabel="Delete"
          onClose={() => {
            setIsDeleting(false);
          }}
          onConfirm={() => {
            setIsDeleting(false);
            void run(() => book.deleteEntry(entry.id)).then((isDone) => {
              if (!isDone) return;
              goBack();
              showToast('Entry deleted', () => {
                runQuietly(() => book.saveEntry(entry));
              });
            });
          }}
        />
      )}
    </div>
  );
}
