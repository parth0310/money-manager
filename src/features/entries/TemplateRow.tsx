import type { ReactNode } from 'react';
import { CategoryIcon } from '../../components/CategoryIcon';
import type { Template } from '../../lib/entries';
import { formatEuro } from '../../lib/money';
import { useTemplateText } from './useTemplateText';

const SIGNS = { income: '+', expense: '−', transfer: '' };

/** One line for a repeating entry or bookmark. */
export function TemplateRow(props: { item: Template; detail: ReactNode }) {
  const { item, detail } = props;
  const { category, kind, name, place } = useTemplateText()(item);
  return (
    <>
      <CategoryIcon
        icon={
          item.type === 'transfer' ? 'transfer' : (category?.icon ?? 'other')
        }
        color={category?.color}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{name} </span>
        <span className="block text-sm text-ink-muted">
          {detail ?? `${kind} · ${place}`}{' '}
        </span>
      </span>
      <span className="font-semibold whitespace-nowrap tabular-nums">
        {SIGNS[item.type]}
        {formatEuro(item.amountCents)}
      </span>
    </>
  );
}
