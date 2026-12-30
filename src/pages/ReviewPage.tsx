import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useParams } from 'react-router';
import { FormError } from '../components/FormError';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import { primaryButton, secondaryButton } from '../components/styles';
import { useToast } from '../components/Toast';
import { useGoBack } from '../components/useGoBack';
import { useBook } from '../data/context';
import { submitLabel, useAction } from '../data/useAction';
import { EntryFields } from '../features/entries/EntryFields';
import {
  entrySchema,
  newValues,
  toEntry,
  type EntryFormValues,
} from '../features/entries/entryForm';
import { toAmountInput } from '../lib/money';
import type { Import } from '../lib/splitwise';

const LIST = '/more/splitwise';

export function ReviewPage() {
  const { id } = useParams();
  const { imports } = useBook();
  // Kept while editing, so a refresh in the background cannot close the form.
  const [item] = useState(() =>
    imports.find((other) => other.id === id && other.status === 'pending'),
  );
  if (!item) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Review expense" backTo={LIST} />
        <EmptyState title="This expense is no longer waiting" />
      </div>
    );
  }
  return <ReviewForm item={item} />;
}

function ReviewForm({ item }: { item: Import }) {
  const book = useBook();
  const { run, runQuietly, isBusy, isBlocked, problem } = useAction();
  const showToast = useToast();
  const goBack = useGoBack(LIST);
  // Stays the same when saving is repeated, so there is never a duplicate.
  const [entryId] = useState(() => crypto.randomUUID());
  const form = useForm<EntryFormValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: {
      ...newValues(book),
      amount: toAmountInput(item.amountCents ?? 0),
      date: item.date,
      title: item.title,
    },
  });

  const approve = form.handleSubmit(async (values) => {
    const entry = toEntry(entryId, values);
    const isDone = await run(() => book.approveImport(item, entry), {
      PF001: 'This expense changed in the meantime. Go back and open it again.',
    });
    if (!isDone) return;
    void book.rememberAccount(values.accountId);
    showToast('Expense approved');
    goBack();
  });

  async function ignore() {
    if (!(await run(() => book.reviewImport(item, 'ignore')))) return;
    showToast('Expense ignored', () => {
      runQuietly(() => book.reviewImport(item, 'bring_back'));
    });
    goBack();
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Review expense" backTo={LIST} />
      <FormProvider {...form}>
        <form
          noValidate
          className="space-y-5 pt-1"
          onSubmit={(event) => {
            void approve(event);
          }}
        >
          <EntryFields saved={undefined} dateLabel="Date" isImported />
          <FormError message={problem} />
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button
              type="submit"
              disabled={isBlocked}
              className={`${primaryButton} sm:flex-1`}
            >
              {submitLabel('Approve', isBusy, problem)}
            </button>
            <button
              type="button"
              disabled={isBlocked}
              className={secondaryButton}
              onClick={() => {
                void ignore();
              }}
            >
              Ignore
            </button>
          </div>
        </form>
      </FormProvider>
    </div>
  );
}
