import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { MoveButtons } from '../components/MoveButtons';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import {
  cardClass,
  primaryButton,
  secondaryButton,
} from '../components/styles';
import { Summary } from '../components/Summary';
import { useBook } from '../data/context';
import { useAction } from '../data/useAction';
import { AccountIcon } from '../features/accounts/AccountIcon';
import {
  ACCOUNT_TYPES,
  accountBalance,
  summarizeBalances,
  type Account,
} from '../lib/accounts';
import { formatEuro } from '../lib/money';

interface AccountGroupProps {
  title: string;
  accounts: Account[];
  balances: Map<string, number>;
  isReordering: boolean;
}

function AccountGroup(props: AccountGroupProps) {
  const { title, accounts, balances, isReordering } = props;
  const { moveAccount } = useBook();
  const { runQuietly, isBlocked } = useAction();
  if (accounts.length === 0) return null;

  return (
    <section aria-label={title}>
      <h2 className="px-1 pb-2 font-semibold">{title}</h2>
      <ul className={cardClass}>
        {accounts.map((account, index) => {
          const balance = balances.get(account.id) ?? 0;
          const content = (
            <>
              <AccountIcon type={account.type} />
              <span className="min-w-0 flex-1 truncate font-medium">
                {account.name}{' '}
              </span>
            </>
          );
          const rowClass = 'flex min-h-16 items-center gap-3 px-3 sm:px-4';
          return (
            <li key={account.id}>
              {isReordering ? (
                <div className={rowClass}>
                  {content}
                  <MoveButtons
                    name={account.name}
                    isFirst={index === 0}
                    isLast={index === accounts.length - 1}
                    isBlocked={isBlocked}
                    onMove={(direction) => {
                      runQuietly(() => moveAccount(account.id, direction));
                    }}
                  />
                </div>
              ) : (
                <Link
                  to={`/accounts/${account.id}`}
                  className={`${rowClass} py-2.5 -outline-offset-2 hover:bg-brand-soft`}
                >
                  {content}
                  <span className="text-right tabular-nums">
                    <span className="block font-semibold whitespace-nowrap">
                      {formatEuro(balance)}{' '}
                    </span>
                    {account.type === 'card' && (
                      <span className="block text-sm text-ink-muted">
                        {balance < 0
                          ? `${formatEuro(-balance)} due`
                          : 'Nothing due'}
                      </span>
                    )}
                  </span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function AccountsPage() {
  const { accounts, entries } = useBook();
  const [isReordering, setIsReordering] = useState(false);
  const balances = new Map(
    accounts.map((account) => [account.id, accountBalance(account, entries)]),
  );
  const summary = summarizeBalances([...balances.values()]);
  const active = accounts.filter(({ archived }) => !archived);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Accounts" />
      <Summary
        label="Total"
        value={formatEuro(summary.total)}
        details={[
          { label: 'Assets', value: formatEuro(summary.assets) },
          { label: 'Liabilities', value: formatEuro(summary.liabilities) },
        ]}
      />
      {accounts.length === 0 && (
        <EmptyState title="No accounts yet">
          Add the places where you keep money, such as your bank or cash.
        </EmptyState>
      )}
      {ACCOUNT_TYPES.map(({ value, label }) => (
        <AccountGroup
          key={value}
          title={label}
          accounts={active.filter(({ type }) => type === value)}
          balances={balances}
          isReordering={isReordering}
        />
      ))}
      <AccountGroup
        title="Archived"
        accounts={accounts.filter(({ archived }) => archived)}
        balances={balances}
        isReordering={false}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/accounts/new" className={primaryButton}>
          <Plus aria-hidden size={20} />
          Add account
        </Link>
        <button
          type="button"
          aria-pressed={isReordering}
          className={secondaryButton}
          onClick={() => {
            setIsReordering(!isReordering);
          }}
        >
          {isReordering ? 'Done' : 'Change order'}
        </button>
      </div>
    </div>
  );
}
