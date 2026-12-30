import type { QueryClient } from '@tanstack/react-query';
import type { Account } from '../lib/accounts';
import type { Category } from '../lib/categories';
import type { Entry } from '../lib/entries';
import { moveWithinGroup, upsertById } from '../lib/lists';
import type { Backup } from '../lib/backup';
import {
  check,
  fetchRows,
  toBook,
  type Book,
  type Db,
  type Settings,
} from './book';

export const BOOK_KEY = ['book'];

type Patch = (book: Book) => Book;

const inOrder = <T extends { sortOrder: number }>(items: T[]) =>
  items.map((item, index) => ({ ...item, sortOrder: index + 1 }));

/** Keeps the newest day first, and new entries at the top of their day. */
const putEntry = (entries: Entry[], entry: Entry) =>
  (entries.some(({ id }) => id === entry.id)
    ? upsertById(entries, entry)
    : [entry, ...entries]
  ).sort((a, b) => b.date.localeCompare(a.date));

/**
 * Everything that changes saved data. Each action throws if it fails.
 * Every new item gets its id on the device, and saving means "make the item
 * with this id look like this". So trying again never creates a duplicate.
 */
export function createActions(db: Db, client: QueryClient, userId: string) {
  // Reordering quickly sends several requests. They must arrive in order.
  let queue: Promise<unknown> = Promise.resolve();
  let waiting = 0;

  async function show(patch: Patch) {
    // An answer that is still on its way would bring back the old state.
    await client.cancelQueries({ queryKey: BOOK_KEY });
    client.setQueryData<Book>(BOOK_KEY, (book) => book && patch(book));
  }

  /** Shows a change after the server has accepted it. */
  async function save(send: () => Promise<unknown>, patch: Patch) {
    // Showing the change stops a refresh that is under way. Without another
    // one, an old copy from the device could stay on the screen.
    const refreshAgain = client.isFetching({ queryKey: BOOK_KEY }) > 0;
    try {
      await send();
    } catch (error) {
      // The change may have arrived even if its answer did not.
      void client.invalidateQueries({ queryKey: BOOK_KEY });
      throw error;
    }
    await show(patch);
    if (refreshAgain) void client.invalidateQueries({ queryKey: BOOK_KEY });
  }

  /**
   * Shows a small change at once and sends it in the background. After the
   * last one, the saved state is loaded again, whether it worked or not.
   */
  async function saveQuickly(send: () => Promise<unknown>, patch: Patch) {
    await show(patch);
    waiting += 1;
    const sent = queue.then(send).finally(() => {
      waiting -= 1;
      if (waiting === 0) {
        void client.invalidateQueries({ queryKey: BOOK_KEY });
      }
    });
    queue = sent.catch(() => undefined);
    await sent;
  }

  async function sendSettings(changes: {
    month_start_day?: number;
    theme?: string;
    last_account_id?: string;
    last_backup_at?: string;
  }) {
    check(await db.from('settings').update(changes).eq('user_id', userId));
  }

  const patchSettings =
    (changes: Partial<Settings>): Patch =>
    (book) => ({ ...book, settings: { ...book.settings, ...changes } });

  function currentBook(): Book {
    const book = client.getQueryData<Book>(BOOK_KEY);
    if (!book) throw new Error('The data is not loaded yet');
    return book;
  }

  return {
    saveEntry: async (entry: Entry) => {
      await save(
        async () => {
          check(
            await db.from('transactions').upsert({
              id: entry.id,
              type: entry.type,
              amount_cents: entry.amountCents,
              date: entry.date,
              title: entry.title,
              note: entry.note,
              account_id: entry.accountId,
              category_id: entry.type === 'transfer' ? null : entry.categoryId,
              to_account_id:
                entry.type === 'transfer' ? entry.toAccountId : null,
              // Also brings back an entry after Undo.
              deleted_at: null,
            }),
          );
        },
        (book) => ({ ...book, entries: putEntry(book.entries, entry) }),
      );
    },

    /** Only a convenience, so a failure is not worth a message. */
    rememberAccount: async (lastAccountId: string) => {
      if (currentBook().settings.lastAccountId === lastAccountId) return;
      await saveQuickly(
        () => sendSettings({ last_account_id: lastAccountId }),
        patchSettings({ lastAccountId }),
      ).catch(() => undefined);
    },

    deleteEntry: async (id: string) => {
      await save(
        async () => {
          check(
            await db
              .from('transactions')
              .update({ deleted_at: new Date().toISOString() })
              .eq('id', id),
          );
        },
        (book) => ({
          ...book,
          entries: book.entries.filter((entry) => entry.id !== id),
        }),
      );
    },

    saveAccount: async (account: Account) => {
      await save(
        async () => {
          check(
            await db.from('accounts').upsert({
              id: account.id,
              name: account.name,
              type: account.type,
              starting_balance_cents: account.startingBalanceCents,
              sort_order: account.sortOrder,
              archived_at: account.archived ? new Date().toISOString() : null,
            }),
          );
        },
        (book) => ({
          ...book,
          accounts: upsertById(book.accounts, account).sort(
            (a, b) => a.sortOrder - b.sortOrder,
          ),
        }),
      );
    },

    deleteAccount: async (id: string) => {
      await save(
        async () => {
          check(await db.from('accounts').delete().eq('id', id));
        },
        (book) => ({
          ...book,
          accounts: book.accounts.filter((account) => account.id !== id),
        }),
      );
    },

    moveAccount: async (id: string, direction: -1 | 1) => {
      await saveQuickly(
        async () => {
          const ids = currentBook().accounts.map((item) => item.id);
          check(await db.rpc('order_accounts', { ids }));
        },
        // Starts from the newest order, so that quick taps add up.
        (book) => ({
          ...book,
          accounts: inOrder(
            moveWithinGroup(
              book.accounts,
              id,
              direction,
              (a, b) => a.type === b.type && a.archived === b.archived,
            ),
          ),
        }),
      );
    },

    saveCategory: async (category: Category) => {
      await save(
        async () => {
          check(
            await db.from('categories').upsert({
              id: category.id,
              name: category.name,
              kind: category.kind,
              icon: category.icon,
              color: category.color,
              sort_order: category.sortOrder,
              archived_at: category.archived ? new Date().toISOString() : null,
            }),
          );
        },
        (book) => ({
          ...book,
          categories: upsertById(book.categories, category).sort(
            (a, b) => a.sortOrder - b.sortOrder,
          ),
        }),
      );
    },

    moveCategory: async (id: string, direction: -1 | 1) => {
      await saveQuickly(
        async () => {
          const ids = currentBook().categories.map((item) => item.id);
          check(await db.rpc('order_categories', { ids }));
        },
        // Starts from the newest order, so that quick taps add up.
        (book) => ({
          ...book,
          categories: inOrder(
            moveWithinGroup(
              book.categories,
              id,
              direction,
              (a, b) => a.kind === b.kind && a.archived === b.archived,
            ),
          ),
        }),
      );
    },

    /** Moves all entries to another category and removes the empty one. */
    mergeCategory: async (fromId: string, intoId: string) => {
      await save(
        async () => {
          check(
            await db.rpc('merge_category', {
              from_id: fromId,
              into_id: intoId,
            }),
          );
        },
        (book) => ({
          ...book,
          entries: book.entries.map((entry) =>
            entry.type !== 'transfer' && entry.categoryId === fromId
              ? { ...entry, categoryId: intoId }
              : entry,
          ),
          categories: book.categories.filter(({ id }) => id !== fromId),
        }),
      );
    },

    /** Everything the server has now, for a backup file. */
    fetchForBackup: () => fetchRows(db),

    /** Moves the backup reminder. The file itself is already saved. */
    rememberBackup: async (lastBackupAt: string) => {
      await saveQuickly(
        () => sendSettings({ last_backup_at: lastBackupAt }),
        patchSettings({ lastBackupAt }),
      );
    },

    /** Replaces all data with a backup. If it fails, nothing changes. */
    restoreBackup: async (backup: Backup) => {
      await save(
        async () => {
          check(await db.rpc('restore_backup', { backup }));
        },
        (book) => ({
          ...toBook(backup),
          settings: {
            ...toBook(backup).settings,
            // These two describe this account, not the file.
            lastBackupAt: book.settings.lastBackupAt,
            startedAt: book.settings.startedAt,
          },
        }),
      );
      void client.invalidateQueries({ queryKey: BOOK_KEY });
    },

    setMonthStartDay: async (monthStartDay: number) => {
      await saveQuickly(
        () => sendSettings({ month_start_day: monthStartDay }),
        patchSettings({ monthStartDay }),
      );
    },

    setTheme: async (theme: Settings['theme']) => {
      await saveQuickly(
        () => sendSettings({ theme }),
        patchSettings({ theme }),
      );
    },
  };
}

export type Actions = ReturnType<typeof createActions>;
