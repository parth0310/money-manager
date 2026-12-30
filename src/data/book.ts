import type { SupabaseClient } from '@supabase/supabase-js';
import { ACCOUNT_TYPES, type Account } from '../lib/accounts';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  type Category,
} from '../lib/categories';
import type { Database } from '../lib/database.types';
import type { Budget } from '../lib/budgets';
import type { Entry } from '../lib/entries';
import { FREQUENCIES, type Bookmark, type Rule } from '../lib/recurring';
import { todayInBerlin } from '../lib/dates';
import {
  IMPORT_STATUSES,
  type Import,
  type SplitwiseState,
} from '../lib/splitwise';

export type Db = SupabaseClient<Database>;
type Tables = Database['public']['Tables'];

export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];

export interface Settings {
  monthStartDay: number;
  theme: Theme;
  lastAccountId: string | null;
  /** When the last backup file was shared or downloaded. */
  lastBackupAt: string | null;
  /** When this person started using the app. */
  startedAt: string | null;
}

/** Everything one user has saved. Balances are calculated from it. */
export interface Book {
  /** Newest first. */
  entries: Entry[];
  accounts: Account[];
  categories: Category[];
  rules: Rule[];
  bookmarks: Bookmark[];
  budgets: Budget[];
  /** Expenses that came from Splitwise, newest first. */
  imports: Import[];
  /** Empty for everybody except the owner. */
  splitwise: SplitwiseState | null;
  settings: Settings;
}

/** A request that failed, with what the server said about it. */
export class RequestFailed extends Error {
  override name = 'RequestFailed';
  code: string;
  status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

interface Answer {
  error: { message: string; code: string } | null;
  status: number;
}

/** Turns an error answer into an exception, so it cannot be overlooked. */
export function check<T extends Answer>(answer: T): T {
  const { error, status } = answer;
  if (error) throw new RequestFailed(error.message, error.code, status);
  return answer;
}

function oneOf<T extends string>(
  allowed: readonly T[],
  value: string,
  fallback: T,
): T {
  return allowed.find((item) => item === value) ?? fallback;
}

const ACCOUNT_COLUMNS =
  'id, name, type, starting_balance_cents, sort_order, archived_at, created_at';
const CATEGORY_COLUMNS =
  'id, name, kind, icon, color, sort_order, archived_at, created_at';
const ENTRY_COLUMNS =
  'id, type, amount_cents, date, title, note, category_id, account_id, to_account_id, source, recurring_rule_id, recurring_date, created_at';
const TEMPLATE_COLUMNS =
  'id, type, amount_cents, title, note, category_id, account_id, to_account_id, created_at';
const RULE_COLUMNS =
  'id, type, amount_cents, title, note, category_id, account_id, to_account_id, frequency, start_date, next_date, end_date, paused, created_at';
const IMPORT_COLUMNS =
  'id, external_id, external_updated_at, date, title, amount_cents, status, reason, transaction_id, created_at';
const SETTINGS_COLUMNS =
  'display_name, month_start_day, theme, last_account_id, last_backup_at, created_at';

type Row<Table extends keyof Tables, Unused extends string> = Omit<
  Tables[Table]['Row'],
  'user_id' | 'updated_at' | Unused
>;
export type AccountRow = Row<'accounts', never>;
export type CategoryRow = Row<'categories', never>;
export type EntryRow = Row<'transactions', 'deleted_at'>;
export type RuleRow = Row<'recurring_rules', never>;
export type BookmarkRow = Row<'bookmarks', never>;
export type BudgetRow = Pick<
  Tables['budgets']['Row'],
  'category_id' | 'month' | 'limit_cents'
>;
export type ImportRow = Row<'splitwise_imports', never>;
export type SettingsRow = Row<'settings', 'id'>;

/** One user's data exactly as the database has it. Also used for backups. */
export interface Rows {
  settings: SettingsRow | null;
  accounts: AccountRow[];
  categories: CategoryRow[];
  transactions: EntryRow[];
  recurring_rules: RuleRow[];
  bookmarks: BookmarkRow[];
  budgets: BudgetRow[];
  splitwise_imports: ImportRow[];
}

/**
 * The server sends at most 1,000 rows at a time, so this keeps asking until
 * every row has arrived. A missing entry would make balances wrong.
 */
async function fetchAll<T extends { id: string }>(
  fetchPart: (
    after: string | undefined,
  ) => PromiseLike<Answer & { data: T[] | null; count: number | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, count } = check(await fetchPart(rows.at(-1)?.id));
    const page = data ?? [];
    rows.push(...page);
    // The count covers this part and everything after it.
    if (page.length === 0 || page.length >= (count ?? Infinity)) break;
  }
  return rows;
}

const fetchEntries = (db: Db) =>
  fetchAll<EntryRow>((after) => {
    const request = db
      .from('transactions')
      .select(ENTRY_COLUMNS, { count: 'exact' })
      .is('deleted_at', null)
      .order('id')
      .limit(1000);
    return after ? request.gt('id', after) : request;
  });

const fetchImports = (db: Db) =>
  fetchAll<ImportRow>((after) => {
    const request = db
      .from('splitwise_imports')
      .select(IMPORT_COLUMNS, { count: 'exact' })
      .order('id')
      .limit(1000);
    return after ? request.gt('id', after) : request;
  });

/** Everybody except the owner has no connection, and sees nothing of this. */
async function fetchSplitwise(db: Db): Promise<SplitwiseState | null> {
  const [{ data: connection }, { data: syncs }] = await Promise.all([
    db
      .from('splitwise_connections')
      .select('start_date, is_connected, last_sync_at')
      .maybeSingle()
      .then(check),
    db
      .from('splitwise_syncs')
      .select(
        'id, finished_at, added, updated, deleted, failed, not_imported, problem',
      )
      .order('finished_at', { ascending: false })
      .limit(10)
      .then(check),
  ]);
  return (
    connection && {
      startDate: connection.start_date,
      isConnected: connection.is_connected,
      lastSyncAt: connection.last_sync_at,
      syncs: (syncs ?? []).map(
        ({ finished_at: finishedAt, not_imported: notImported, ...sync }) => ({
          ...sync,
          finishedAt,
          notImported,
        }),
      ),
    }
  );
}

export async function fetchRows(db: Db): Promise<Rows> {
  const [
    transactions,
    accounts,
    categories,
    rules,
    bookmarks,
    budgets,
    imports,
    settings,
  ] = await Promise.all([
    fetchEntries(db),
    db
      .from('accounts')
      .select(ACCOUNT_COLUMNS)
      .order('sort_order')
      .order('created_at')
      .then(check),
    db
      .from('categories')
      .select(CATEGORY_COLUMNS)
      .order('sort_order')
      .order('created_at')
      .then(check),
    db
      .from('recurring_rules')
      .select(RULE_COLUMNS)
      .order('next_date')
      .order('created_at')
      .then(check),
    db
      .from('bookmarks')
      .select(TEMPLATE_COLUMNS)
      .order('created_at')
      .then(check),
    db
      .from('budgets')
      .select('category_id, month, limit_cents')
      .order('month', { ascending: false })
      .then(check),
    fetchImports(db),
    db.from('settings').select(SETTINGS_COLUMNS).maybeSingle().then(check),
  ]);
  const entryIds = new Set(transactions.map(({ id }) => id));
  return {
    transactions,
    accounts: accounts.data ?? [],
    categories: categories.data ?? [],
    recurring_rules: rules.data ?? [],
    bookmarks: bookmarks.data ?? [],
    budgets: budgets.data ?? [],
    // An ignored expense can still point to a deleted entry.
    splitwise_imports: imports.map((row) => ({
      ...row,
      transaction_id:
        row.transaction_id && entryIds.has(row.transaction_id)
          ? row.transaction_id
          : null,
    })),
    settings: settings.data,
  };
}

/** The part that entries, repeating entries and bookmarks have in common. */
function toTemplate(row: BookmarkRow | RuleRow | EntryRow): Bookmark {
  const base = {
    id: row.id,
    amountCents: row.amount_cents,
    title: row.title,
    note: row.note,
    accountId: row.account_id,
  };
  return row.type === 'transfer'
    ? { ...base, type: 'transfer', toAccountId: row.to_account_id ?? '' }
    : {
        ...base,
        type: row.type === 'income' ? 'income' : 'expense',
        categoryId: row.category_id ?? '',
      };
}

const toEntry = (row: EntryRow): Entry => ({
  ...toTemplate(row),
  date: row.date,
  ...(row.source === 'splitwise' && { isImported: true }),
});

const toRule = (row: RuleRow): Rule => ({
  ...toTemplate(row),
  frequency: oneOf(FREQUENCIES, row.frequency, 'monthly'),
  startDate: row.start_date,
  nextDate: row.next_date,
  endDate: row.end_date,
  paused: row.paused,
});

const toImport = (row: ImportRow): Import => ({
  id: row.id,
  date: row.date,
  title: row.title,
  amountCents: row.amount_cents,
  status: oneOf(IMPORT_STATUSES, row.status, 'ignored'),
  reason:
    row.reason === 'currency' || row.reason === 'several_payers'
      ? row.reason
      : null,
  entryId: row.transaction_id,
});

/** Translates database rows into the shape the screens use. */
export function toBook(
  {
    transactions,
    accounts,
    categories,
    recurring_rules: rules,
    bookmarks,
    budgets,
    splitwise_imports: imports,
    settings,
  }: Rows,
  splitwise: SplitwiseState | null,
): Book {
  return {
    entries: [...transactions]
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          Date.parse(b.created_at) - Date.parse(a.created_at),
      )
      .map(toEntry),
    accounts: accounts.map((row) => ({
      id: row.id,
      name: row.name,
      type: oneOf(
        ACCOUNT_TYPES.map(({ value }) => value),
        row.type,
        'other',
      ),
      startingBalanceCents: row.starting_balance_cents,
      sortOrder: row.sort_order,
      archived: row.archived_at !== null,
    })),
    categories: categories.map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.kind === 'income' ? 'income' : 'expense',
      icon: oneOf(CATEGORY_ICONS, row.icon, 'other'),
      color: oneOf(CATEGORY_COLORS, row.color, 'teal'),
      sortOrder: row.sort_order,
      archived: row.archived_at !== null,
    })),
    rules: rules.map(toRule),
    bookmarks: bookmarks.map(toTemplate),
    budgets: budgets.map((row) => ({
      categoryId: row.category_id,
      month: row.month,
      limitCents: row.limit_cents,
    })),
    imports: imports.map(toImport).sort((a, b) => b.date.localeCompare(a.date)),
    splitwise,
    settings: {
      monthStartDay: settings?.month_start_day ?? 1,
      theme: oneOf(THEMES, settings?.theme ?? '', 'light'),
      lastAccountId: settings?.last_account_id ?? null,
      lastBackupAt: settings?.last_backup_at ?? null,
      startedAt: settings?.created_at ?? null,
    },
  };
}

/**
 * Loads everything. The server creates repeating entries every night. If that
 * has not happened yet, for example because the project was paused, the app
 * asks for it. Doing it twice is harmless.
 */
export async function fetchBook(db: Db): Promise<Book> {
  const [rows, splitwise] = await Promise.all([
    fetchRows(db),
    fetchSplitwise(db),
  ]);
  const today = todayInBerlin();
  const isDue = rows.recurring_rules.some(
    ({ paused, next_date, end_date }) =>
      !paused && next_date <= today && (!end_date || next_date <= end_date),
  );
  if (!isDue) return toBook(rows, splitwise);
  // If it fails, the data that is there is still correct.
  const { error } = await db.rpc('add_due_entries');
  return toBook(error ? rows : await fetchRows(db), splitwise);
}
