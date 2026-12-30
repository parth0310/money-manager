import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import { cardClass, secondaryButton } from '../components/styles';
import { useBook } from '../data/context';
import { TemplateRow } from '../features/entries/TemplateRow';
import { formatMediumDate } from '../lib/dates';
import { FREQUENCY_NAMES, ruleStatus, type Rule } from '../lib/recurring';

function describe(rule: Rule): string {
  const status = {
    active: `next on ${formatMediumDate(rule.nextDate)}`,
    paused: 'paused',
    ended: 'ended',
  }[ruleStatus(rule)];
  return `${FREQUENCY_NAMES[rule.frequency]}, ${status}`;
}

export function RepeatingPage() {
  const { rules } = useBook();
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Repeating entries" backTo="/more" />
      <p className="px-1 text-ink-muted">
        These are added by themselves on the right day, even when the app is
        closed.
      </p>
      {rules.length === 0 ? (
        <EmptyState title="No repeating entries yet">
          For example your rent or your salary.
        </EmptyState>
      ) : (
        <ul className={cardClass}>
          {rules.map((rule) => (
            <li key={rule.id}>
              <Link
                to={`/more/repeating/${rule.id}`}
                className="flex min-h-16 items-center gap-3 px-3 py-2.5 -outline-offset-2 hover:bg-brand-soft sm:px-4"
              >
                <TemplateRow item={rule} detail={describe(rule)} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link to="/more/repeating/new" className={`${secondaryButton} w-full`}>
        <Plus aria-hidden size={20} />
        Add repeating entry
      </Link>
    </div>
  );
}
