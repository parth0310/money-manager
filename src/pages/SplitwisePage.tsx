import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { FormError } from '../components/FormError';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import { cardClass, primaryButton } from '../components/styles';
import { useToast } from '../components/Toast';
import { useBook } from '../data/context';
import { useAction } from '../data/useAction';
import { Disconnect } from '../features/splitwise/Disconnect';
import { ImportList } from '../features/splitwise/ImportList';
import { Notifications } from '../features/splitwise/Notifications';
import { formatMediumDate, formatMoment } from '../lib/dates';
import {
  describeCounts,
  SYNC_PROBLEMS,
  type Import,
  type Sync,
} from '../lib/splitwise';

function Section(props: { title: string; text?: string; children: ReactNode }) {
  const { title, text, children } = props;
  return (
    <section aria-label={title} className="space-y-2">
      <h2 className="px-1 font-semibold">{title}</h2>
      {text && <p className="px-1 text-sm text-ink-muted">{text}</p>}
      {children}
    </section>
  );
}

function Collapsed(props: { title: string; children: ReactNode }) {
  return (
    <details>
      <summary className="flex min-h-11 cursor-pointer items-center px-1 font-semibold">
        {props.title}
      </summary>
      {props.children}
    </details>
  );
}

function History({ syncs }: { syncs: Sync[] }) {
  return (
    <ul className={cardClass}>
      {syncs.map((sync) => (
        <li key={sync.id} className="px-4 py-3">
          <span className="block font-medium">
            {formatMoment(sync.finishedAt)}{' '}
          </span>
          <span
            className={`block text-sm ${sync.problem ? 'text-expense' : 'text-ink-muted'}`}
          >
            {sync.problem
              ? (SYNC_PROBLEMS[sync.problem] ?? SYNC_PROBLEMS.sync_failed)
              : describeCounts(sync)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function SplitwisePage() {
  const { splitwise, imports, ...book } = useBook();
  const { run, runQuietly, isBusy, isBlocked, problem } = useAction();
  const showToast = useToast();

  if (!splitwise) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Splitwise" backTo="/more" />
        <EmptyState title="Splitwise is not available for this account" />
      </div>
    );
  }
  const { isConnected, lastSyncAt, startDate, syncs } = splitwise;
  const withStatus = (status: Import['status']) =>
    imports.filter((item) => item.status === status);
  const waiting = withStatus('pending');
  const unsupported = withStatus('unsupported');
  const ignored = withStatus('ignored');
  const toCheck = withStatus('approved').filter(({ reason }) => reason);

  async function sync() {
    await run(async () => {
      if (!isConnected) await book.connectSplitwise();
      showToast(describeCounts(await book.syncSplitwise()));
    }, SYNC_PROBLEMS);
  }

  const review = (item: Import, decision: 'ignore' | 'bring_back') => {
    runQuietly(() => book.reviewImport(item, decision));
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title="Splitwise" backTo="/more" />
      <div className="space-y-3">
        <p className="px-1 text-ink-muted">
          {isConnected
            ? lastSyncAt
              ? `Last sync: ${formatMoment(lastSyncAt)}`
              : 'Not synced yet'
            : `Imports your share of expenses from ${formatMediumDate(startDate)} on. Nothing in Splitwise is ever changed.`}
        </p>
        {isConnected && (
          <p className="px-1 text-sm text-ink-muted">
            It also syncs by itself every 6 hours. New expenses wait here until
            you review them.
          </p>
        )}
        <FormError message={problem} />
        <button
          type="button"
          disabled={isBlocked}
          className={`${primaryButton} w-full`}
          onClick={() => {
            void sync();
          }}
        >
          <RefreshCw
            aria-hidden
            size={20}
            className={isBusy ? 'motion-safe:animate-spin' : ''}
          />
          {isBusy ? 'Syncing…' : isConnected ? 'Sync now' : 'Connect Splitwise'}
        </button>
      </div>

      {waiting.length > 0 && (
        <Section title="To review">
          <ImportList
            items={waiting}
            linkTo={({ id }) => `/more/splitwise/${id}`}
          />
        </Section>
      )}
      {isConnected && waiting.length === 0 && (
        <EmptyState title="Nothing to review">
          New expenses from Splitwise appear here.
        </EmptyState>
      )}
      {toCheck.length > 0 && (
        <Section
          title="Please check"
          text="These changed in Splitwise in a way that cannot be imported. Your entry kept its last amount."
        >
          <ImportList
            items={toCheck.map((item) => ({ ...item, amountCents: null }))}
            linkTo={({ entryId }) => `/entry/${entryId ?? ''}`}
            action={{
              label: 'Done',
              isDisabled: isBlocked,
              onClick: ({ id }) => {
                const item = imports.find((other) => other.id === id);
                if (item) runQuietly(() => book.reviewImport(item, 'checked'));
              },
            }}
          />
        </Section>
      )}
      {unsupported.length > 0 && (
        <Section
          title="Not imported"
          text="If one of these belongs to you, add it by hand. The amount is your share."
        >
          <ImportList
            items={unsupported}
            action={{
              label: 'Hide',
              isDisabled: isBlocked,
              onClick: (item) => {
                review(item, 'ignore');
              },
            }}
          />
        </Section>
      )}

      <div className="space-y-2">
        {ignored.length > 0 && (
          <Collapsed title={`Ignored (${ignored.length})`}>
            <ImportList
              items={ignored}
              action={{
                label: 'Bring back',
                isDisabled: isBlocked,
                onClick: (item) => {
                  review(item, 'bring_back');
                },
              }}
            />
          </Collapsed>
        )}
        {syncs.length > 0 && (
          <Collapsed title="Sync history">
            <History syncs={syncs} />
          </Collapsed>
        )}
      </div>
      {isConnected && <Notifications />}
      {isConnected && <Disconnect />}
    </div>
  );
}
