import { z } from 'zod';
import type { LoadedBook } from '../../data/context';
import type { Entry, Template } from '../../lib/entries';
import { parseEuro, toAmountInput } from '../../lib/money';

export const entrySchema = z
  .object({
    type: z.enum(['expense', 'income', 'transfer']),
    amount: z.string().superRefine((value, context) => {
      const cents = parseEuro(value);
      if (cents === null) {
        context.addIssue({
          code: 'custom',
          message: 'Enter an amount, for example 12,50',
        });
      } else if (cents === 0) {
        context.addIssue({
          code: 'custom',
          message: 'The amount must be more than 0',
        });
      }
    }),
    date: z.iso
      .date('Choose a date')
      .refine(
        (date) => date >= '1900-01-01' && date <= '2200-12-31',
        'Choose a date between 1900 and 2200',
      ),
    categoryId: z.string(),
    accountId: z.string().min(1, 'Choose an account'),
    toAccountId: z.string(),
    title: z.string().trim().max(80, 'Use 80 characters or fewer'),
    note: z.string().trim().max(500, 'Use 500 characters or fewer'),
  })
  .superRefine((values, context) => {
    if (values.type !== 'transfer') {
      if (!values.categoryId) {
        context.addIssue({
          code: 'custom',
          path: ['categoryId'],
          message: 'Choose a category',
        });
      }
    } else if (!values.toAccountId) {
      context.addIssue({
        code: 'custom',
        path: ['toAccountId'],
        message: 'Choose an account',
      });
    } else if (values.toAccountId === values.accountId) {
      context.addIssue({
        code: 'custom',
        path: ['toAccountId'],
        message: 'Choose a different account from the one above',
      });
    }
  });

export type EntryFormValues = z.infer<typeof entrySchema>;

export const toFormValues = (entry: Entry): EntryFormValues => ({
  ...toTemplateValues(entry),
  date: entry.date,
});

function toTemplateValues(entry: Template) {
  return {
    type: entry.type,
    amount: toAmountInput(entry.amountCents),
    categoryId: entry.type === 'transfer' ? '' : entry.categoryId,
    accountId: entry.accountId,
    toAccountId: entry.type === 'transfer' ? entry.toAccountId : '',
    title: entry.title,
    note: entry.note,
  };
}

export function toEntry(id: string, values: EntryFormValues): Entry {
  const base = {
    id,
    amountCents: parseEuro(values.amount) ?? 0,
    date: values.date,
    accountId: values.accountId,
    title: values.title,
    note: values.note,
  };
  return values.type === 'transfer'
    ? { ...base, type: values.type, toAccountId: values.toAccountId }
    : { ...base, type: values.type, categoryId: values.categoryId };
}

/**
 * The start of a new entry, empty or from a bookmark or another entry. An
 * archived account or category has to be chosen again.
 */
export function newValues(
  book: Pick<LoadedBook, 'accounts' | 'categories' | 'lastAccountId' | 'today'>,
  original?: Template,
): EntryFormValues {
  const { today: date, lastAccountId: accountId } = book;
  if (!original) {
    return {
      type: 'expense',
      amount: '',
      date,
      categoryId: '',
      accountId,
      toAccountId: '',
      title: '',
      note: '',
    };
  }
  const values = toTemplateValues(original);
  const isActive = (items: { id: string; archived: boolean }[], id: string) =>
    items.some((item) => item.id === id && !item.archived);
  return {
    ...values,
    date,
    categoryId: isActive(book.categories, values.categoryId)
      ? values.categoryId
      : '',
    accountId: isActive(book.accounts, values.accountId)
      ? values.accountId
      : accountId,
    toAccountId: isActive(book.accounts, values.toAccountId)
      ? values.toAccountId
      : '',
  };
}
