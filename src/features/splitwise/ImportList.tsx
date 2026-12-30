import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cardClass } from '../../components/styles';
import { formatMediumDate } from '../../lib/dates';
import { formatEuro } from '../../lib/money';
import { REASONS, type Import } from '../../lib/splitwise';

const nameOf = (item: Import) => item.title || 'No description';

function Details({ item }: { item: Import }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{nameOf(item)} </span>
        <span className="block text-sm text-ink-muted">
          {formatMediumDate(item.date)}
          {item.reason && `, ${REASONS[item.reason]}`}{' '}
        </span>
      </span>
      {item.amountCents !== null && (
        <span className="font-semibold whitespace-nowrap tabular-nums">
          {formatEuro(item.amountCents)}
        </span>
      )}
    </>
  );
}

/** Expenses from Splitwise that need, or had, a decision. */
export function ImportList(props: {
  items: Import[];
  linkTo?: (item: Import) => string;
  action?: {
    label: string;
    isDisabled: boolean;
    onClick: (item: Import) => void;
  };
}): ReactNode {
  const { items, linkTo, action } = props;
  return (
    <ul className={cardClass}>
      {items.map((item) => (
        <li key={item.id} className="flex items-center">
          {linkTo ? (
            <Link
              to={linkTo(item)}
              className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-2.5 -outline-offset-2 hover:bg-brand-soft"
            >
              <Details item={item} />
            </Link>
          ) : (
            <span className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-2.5">
              <Details item={item} />
            </span>
          )}
          {action && (
            <button
              type="button"
              disabled={action.isDisabled}
              aria-label={`${action.label}: ${nameOf(item)}`}
              className="mr-1 min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-60"
              onClick={() => {
                action.onClick(item);
              }}
            >
              {action.label}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
