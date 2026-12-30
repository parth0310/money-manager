import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router';
import { z } from 'zod';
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
  secondaryButton,
} from '../components/styles';
import { useToast } from '../components/Toast';
import { useGoBack } from '../components/useGoBack';
import { useBook } from '../data/context';
import { submitLabel, useAction } from '../data/useAction';
import { ACCOUNT_TYPES, type Account } from '../lib/accounts';
import { usesAccount } from '../lib/entries';
import { nextSortOrder } from '../lib/lists';
import { formatEuro, parseEuro, toAmountInput } from '../lib/money';

const accountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name')
    .max(40, 'Use 40 characters or fewer'),
  type: z.enum(['cash', 'bank', 'card', 'savings', 'other']),
  amount: z
    .string()
    .refine(
      (value) => parseEuro(value) !== null,
      'Enter an amount, for example 250,00',
    ),
  // The iPhone number keypad has no minus key, so this is a choice instead.
  side: z.enum(['have', 'owe']),
});

type AccountFormValues = z.infer<typeof accountSchema>;

export function AccountFormPage() {
  const { id } = useParams();
  return <AccountById key={id ?? 'new'} id={id} />;
}

function AccountById({ id }: { id: string | undefined }) {
  const { accounts } = useBook();
  // Kept while editing, so a refresh in the background cannot close the form.
  const [account] = useState(() => accounts.find((item) => item.id === id));

  if (id && !account) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Edit account" backTo="/accounts" />
        <EmptyState title="This account no longer exists" />
      </div>
    );
  }
  return <AccountForm account={account} />;
}

function AccountForm({ account }: { account?: Account }) {
  const { accounts, entries, rules, bookmarks, saveAccount, deleteAccount } =
    useBook();
  const { run, runQuietly, isBusy, isBlocked, problem } = useAction();
  // Stays the same when saving is repeated, so there is never a duplicate.
  const [id] = useState(() => account?.id ?? crypto.randomUUID());
  const showToast = useToast();
  const navigate = useNavigate();
  const goBack = useGoBack('/accounts');
  const [isDeleting, setIsDeleting] = useState(false);
  const starting = account?.startingBalanceCents ?? 0;
  const hasEntries =
    account !== undefined &&
    entries.some((entry) => usesAccount(entry, account.id));

  const isTemplate =
    account !== undefined &&
    [...rules, ...bookmarks].some((item) => usesAccount(item, account.id));

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<AccountFormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      name: account?.name ?? '',
      type: account?.type ?? 'bank',
      amount: toAmountInput(Math.abs(starting)),
      side: starting < 0 ? 'owe' : 'have',
    },
  });
  const [side, amount] = useWatch({ control, name: ['side', 'amount'] });
  const cents = parseEuro(amount);

  const save = handleSubmit(async (values) => {
    const value = parseEuro(values.amount) ?? 0;
    const isSaved = await run(() =>
      saveAccount({
        id,
        name: values.name,
        type: values.type,
        startingBalanceCents:
          values.side === 'owe' && value > 0 ? -value : value,
        sortOrder: account?.sortOrder ?? nextSortOrder(accounts),
        archived: account?.archived ?? false,
      }),
    );
    if (!isSaved) return;
    showToast(account ? 'Changes saved' : 'Account added');
    goBack();
  });

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title={account ? 'Edit account' : 'Add account'}
        backTo="/accounts"
      />
      <form
        noValidate
        className="space-y-5 pt-1"
        onSubmit={(event) => {
          void save(event);
        }}
      >
        <Field label="Name" error={errors.name?.message}>
          {(field) => (
            <input
              {...field}
              {...register('name')}
              autoComplete="off"
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Type">
          {(field) => (
            <select {...field} {...register('type')} className={selectClass}>
              {ACCOUNT_TYPES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          label="Starting balance in euros"
          error={errors.amount?.message}
          hint={
            cents === null
              ? 'For example 250,00'
              : `Saved as ${formatEuro(side === 'owe' ? -cents : cents)}`
          }
        >
          {(field) => (
            <input
              {...field}
              {...register('amount')}
              inputMode="decimal"
              autoComplete="off"
              className={`${inputClass} tabular-nums`}
            />
          )}
        </Field>
        <SegmentedControl
          label="Starting balance means"
          options={[
            { value: 'have', label: 'Money I have' },
            { value: 'owe', label: 'Money I owe' },
          ]}
          value={side}
          onChange={(next) => {
            setValue('side', next);
          }}
        />

        <FormError message={problem} />
        <button
          type="submit"
          disabled={isBlocked}
          className={`${primaryButton} w-full`}
        >
          {submitLabel(
            account ? 'Save changes' : 'Add account',
            isBusy,
            problem,
          )}
        </button>
        {account && (
          <div className="space-y-2 border-t border-line pt-5">
            <button
              type="button"
              disabled={isBlocked}
              className={`${secondaryButton} w-full`}
              onClick={() => {
                void run(() =>
                  saveAccount({ ...account, archived: !account.archived }),
                ).then((isDone) => {
                  if (!isDone) return;
                  showToast(
                    account.archived ? 'Account restored' : 'Account archived',
                  );
                  void navigate('/accounts', { replace: true });
                });
              }}
            >
              {account.archived ? 'Restore account' : 'Archive account'}
            </button>
            {hasEntries || isTemplate ? (
              <p className="px-1 text-sm text-ink-muted">
                {hasEntries
                  ? 'This account has entries, so it can be archived but not deleted.'
                  : 'A repeating entry or bookmark uses this account. Change or delete that first.'}
              </p>
            ) : (
              <button
                type="button"
                disabled={isBlocked}
                className={`${dangerButton} w-full`}
                onClick={() => {
                  setIsDeleting(true);
                }}
              >
                Delete account
              </button>
            )}
          </div>
        )}
      </form>
      {account && (
        <ConfirmDialog
          open={isDeleting}
          title={`Delete ${account.name}?`}
          text="This account has no entries. You can undo this for a few seconds afterwards."
          confirmLabel="Delete"
          onClose={() => {
            setIsDeleting(false);
          }}
          onConfirm={() => {
            setIsDeleting(false);
            void run(() => deleteAccount(account.id), {
              '23503':
                'Entries you deleted from this account can still be restored for 30 days. Until then, archive the account instead.',
            }).then((isDone) => {
              if (!isDone) return;
              void navigate('/accounts', { replace: true });
              showToast('Account deleted', () => {
                runQuietly(() => saveAccount(account));
              });
            });
          }}
        />
      )}
    </div>
  );
}
