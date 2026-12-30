import { useBook } from '../../data/context';
import type { Template } from '../../lib/entries';

/** The words that describe an entry, repeating entry or bookmark in a list. */
export function useTemplateText() {
  const { accounts, categories } = useBook();
  const accountName = (id: string) =>
    accounts.find((account) => account.id === id)?.name ?? 'Deleted account';

  return (item: Template) => {
    const category =
      item.type === 'transfer'
        ? undefined
        : categories.find(({ id }) => id === item.categoryId);
    const kind =
      item.type === 'transfer' ? 'Transfer' : (category?.name ?? 'No category');
    return {
      category,
      kind,
      name: item.title || item.note || kind,
      place:
        item.type === 'transfer'
          ? `${accountName(item.accountId)} → ${accountName(item.toAccountId)}`
          : accountName(item.accountId),
    };
  };
}
