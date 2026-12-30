import type { SupabaseClient } from '@supabase/supabase-js';
import { ACCOUNT_TYPES, type Account } from '../lib/accounts';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  type Category,
} from '../lib/categories';
import type { Database } from '../lib/database.types';
import type { Entry } from '../lib/entries';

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
  'id, type, amount_cents, date, title, note, category_id, account_id, to_account_id, source, created_at';
const SETTINGS_COLUMNS =
  'display_name, month_start_day, theme, last_account_id, last_backup_at, created_at';

type Row<Table extends keyof Tables, Unused extends string> = Omit<
  Tables[Table]['Row'],
  'user_id' | 'updated_at' | Unused
>;
export type AccountRow = Row<'accounts', never>;
export type CategoryRow = Row<'categories', never>;
export type EntryRow = Row<'transactions', 'deleted_at'>;
export type SettingsRow = Row<'settings', 'id'>;

/** One user's data exactly as the database has it. Also used for backups. */
export interface Rows {
  settings: SettingsRow | null;
  accounts: AccountRow[];
  categories: CategoryRow[];
  transactions: EntryRow[];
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
  const [transactions, accounts, categories, settings] = await Promise.all([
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
    db.from('settings').select(SETTINGS_COLUMNS).maybeSingle().then(check),
  ]);
  return {
    transactions,
    accounts: accounts.data ?? [],
    categories: categories.data ?? [],
    settings: settings.data,
  };
}

function toEntry(row: EntryRow): Entry {
  const base = {
    id: row.id,
    amountCents: row.amount_cents,
    date: row.date,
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

/** Translates database rows into the shape the screens use. */
export function toBook({
  transactions,
  accounts,
  categories,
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
    settings: {
      monthStartDay: settings?.month_start_day ?? 1,
      theme: oneOf(THEMES, settings?.theme ?? '', 'light'),
      lastAccountId: settings?.last_account_id ?? null,
      lastBackupAt: settings?.last_backup_at ?? null,
      startedAt: settings?.created_at ?? null,
    },
  };
}

export const fetchBook = async (db: Db): Promise<Book> =>
  toBook(await fetchRows(db));
