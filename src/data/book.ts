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
}

/**
 * The server sends at most 1,000 rows at a time, so this keeps asking until
 * every entry has arrived. A missing entry would make balances wrong.
 */
async function fetchEntries(db: Db): Promise<EntryRow[]> {
  const rows: EntryRow[] = [];
  for (;;) {
    let request = db
      .from('transactions')
      .select(ENTRY_COLUMNS, { count: 'exact' })
      .is('deleted_at', null)
      .order('id')
      .limit(1000);
    const last = rows.at(-1);
    if (last) request = request.gt('id', last.id);
    const { data, count } = check(await request);
    const page = data ?? [];
    rows.push(...page);
    // The count covers this part and everything after it.
    if (page.length === 0 || page.length >= (count ?? Infinity)) break;
  }
  return rows;
}

export async function fetchRows(db: Db): Promise<Rows> {
  const [
    transactions,
    accounts,
    categories,
    rules,
    bookmarks,
    budgets,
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
    db.from('settings').select(SETTINGS_COLUMNS).maybeSingle().then(check),
  ]);
  return {
    transactions,
    accounts: accounts.data ?? [],
    categories: categories.data ?? [],
    recurring_rules: rules.data ?? [],
    bookmarks: bookmarks.data ?? [],
    budgets: budgets.data ?? [],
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
});

const toRule = (row: RuleRow): Rule => ({
  ...toTemplate(row),
  frequency: oneOf(FREQUENCIES, row.frequency, 'monthly'),
  startDate: row.start_date,
  nextDate: row.next_date,
  endDate: row.end_date,
  paused: row.paused,
});

/** Translates database rows into the shape the screens use. */
export function toBook({
  transactions,
  accounts,
  categories,
  recurring_rules: rules,
  bookmarks,
  budgets,
  settings,
}: Rows): Book {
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
  const rows = await fetchRows(db);
  const today = todayInBerlin();
  const isDue = rows.recurring_rules.some(
    ({ paused, next_date, end_date }) =>
      !paused && next_date <= today && (!end_date || next_date <= end_date),
  );
  if (!isDue) return toBook(rows);
  // If it fails, the data that is there is still correct.
  const { error } = await db.rpc('add_due_entries');
  return toBook(error ? rows : await fetchRows(db));
}
