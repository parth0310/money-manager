import { Link, useParams } from 'react-router';
import { AddEntryButton } from '../components/AddEntryButton';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import { Summary } from '../components/Summary';
import { useBook } from '../data/context';
import { EntryList } from '../features/entries/EntryList';
import { accountBalance } from '../lib/accounts';
import { usesAccount } from '../lib/entries';
import { formatEuro } from '../lib/money';

export function AccountPage() {
  const { id = '' } = useParams();
  const { accounts, entries } = useBook();
  const account = accounts.find((item) => item.id === id);

  if (!account) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Account" backTo="/accounts" />
        <EmptyState title="This account no longer exists" />
      </div>
    );
  }

  const balance = accountBalance(account, entries);
  const details = [
    {
      label: 'Starting balance',
      value: formatEuro(account.startingBalanceCents),
    },
  ];
  if (account.type === 'card') {
    details.unshift({
      label: 'Amount due',
      value: formatEuro(Math.max(0, -balance)),
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={account.name}
        backTo="/accounts"
        action={
          <Link
            to={`/accounts/${id}/edit`}
            className="inline-flex min-h-11 items-center rounded-xl px-4 font-semibold text-brand hover:bg-brand-soft"
          >
            Edit
          </Link>
        }
      />
      <Summary
        label={account.archived ? 'Balance (archived)' : 'Balance'}
        value={formatEuro(balance)}
        details={details}
      />
      <EntryList
        entries={entries.filter((entry) => usesAccount(entry, id))}
        heading="month"
        accountId={id}
        emptyTitle="No entries in this account"
      />
      {!account.archived && <AddEntryButton query={`?account=${id}`} />}
    </div>
  );
}
