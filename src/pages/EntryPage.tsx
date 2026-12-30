import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { Link, useParams, useSearchParams } from 'react-router';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FormError } from '../components/FormError';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import { dangerButton, primaryButton } from '../components/styles';
import { useToast } from '../components/Toast';
import { useGoBack } from '../components/useGoBack';
import { useBook } from '../data/context';
import { submitLabel, useAction } from '../data/useAction';
import { BookmarkPicker } from '../features/entries/BookmarkPicker';
import { EntryFields } from '../features/entries/EntryFields';
import { UseAgain } from '../features/entries/UseAgain';
import {
  entrySchema,
  newValues,
  toEntry,
  toFormValues,
  type EntryFormValues,
} from '../features/entries/entryForm';
import type { Entry } from '../lib/entries';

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
  // Duplicating starts with the values of another entry.
  const [original] = useState(() =>
    book.entries.find((item) => item.id === params.get('copy')),
  );
  const [chosen] = useState(() => ({
    date: params.get('date') ?? book.today,
    ...(params.has('account') && { accountId: params.get('account') ?? '' }),
  }));
  const [isDeleting, setIsDeleting] = useState(false);
  // Stays the same when saving is repeated, so there is never a duplicate.
  const [id] = useState(() => entry?.id ?? crypto.randomUUID());
  const { run, runQuietly, isBusy, isBlocked, problem } = useAction();

  const form = useForm<EntryFormValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: entry
      ? toFormValues(entry)
      : { ...newValues(book, original), ...chosen },
  });

  const save = form.handleSubmit(async (values) => {
    const next = { ...toEntry(id, values), isImported: entry?.isImported };
    if (!(await run(() => book.saveEntry(next)))) return;
    void book.rememberAccount(values.accountId);
    showToast(entry ? 'Changes saved' : 'Entry added');
    goBack();
  });

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title={entry ? 'Edit entry' : 'Add entry'} backTo="/" />
      {!entry && (
        <BookmarkPicker
          onPick={(bookmark) => {
            form.reset({
              ...newValues(book, bookmark),
              date: form.getValues('date'),
            });
          }}
        />
      )}
      <FormProvider {...form}>
        <form
          noValidate
          className="space-y-5 pt-1"
          onSubmit={(event) => {
            void save(event);
          }}
        >
          <EntryFields
            saved={entry}
            dateLabel="Date"
            isImported={entry?.isImported}
          />

          <FormError message={problem} />
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button
              type="submit"
              disabled={isBlocked}
              className={`${primaryButton} sm:flex-1`}
            >
              {submitLabel(
                entry ? 'Save changes' : 'Add entry',
                isBusy,
                problem,
              )}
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
      </FormProvider>

      {entry && <UseAgain entry={entry} />}

      {entry && (
        <ConfirmDialog
          open={isDeleting}
          title="Delete this entry?"
          text={
            entry.isImported
              ? 'Its Splitwise expense is then ignored. You can bring it back under More, then Splitwise.'
              : 'You can undo this for a few seconds afterwards.'
          }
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
