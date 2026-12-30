/**
 * A small stand-in for the Supabase server, used by the component and browser
 * tests, so they never touch the real project. It covers only what the app
 * asks for. The real server is tested in supabase/tests.
 */
import { occurrenceFrom, type Frequency } from '../lib/recurring';
import { addDays, todayInBerlin } from '../lib/dates';
import { getInventedHistory } from './inventedEntries';
import { INVENTED_ACCOUNTS, INVENTED_CATEGORIES } from './inventedLists';

export const FAKE_URL = 'https://supabase.test';
export const PASSWORD = 'invented-password-1';
/** The invented entries end on this day. */
export const TODAY = '2026-12-29';

interface FakeUser {
  id: string;
  email: string;
  password: string;
  passwordSet: boolean;
}

type Value = string | number | boolean | null;
type Row = Record<string, Value>;

const RESTORED = [
  'splitwise_imports',
  'transactions',
  'recurring_rules',
  'bookmarks',
  'budgets',
  'accounts',
  'categories',
] as const;

type BackupContent = { settings: Row } & Record<
  (typeof RESTORED)[number],
  Row[]
>;

export interface FakeRequest {
  method: string;
  url: string;
  authorization: string;
  body: string;
}

interface FakeResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

const ANNA = 'aaaaaaaa-0000-0000-0000-000000000000';
const BEN = 'bbbbbbbb-0000-0000-0000-000000000000';
const done: FakeResponse = { status: 204, body: null };

const failed = (status: number, code: string): FakeResponse => ({
  status,
  body: { code, message: code },
});

function createTables(): Record<string, Row[]> {
  const own = { user_id: ANNA, created_at: '2026-01-01T00:00:00Z' };
  return {
    settings: [
      {
        ...own,
        id: 'settings-anna',
        display_name: 'Anna',
        month_start_day: 1,
        theme: 'light',
        last_account_id: 'card',
        last_backup_at: null,
        created_at: '2026-12-20T00:00:00Z',
      },
    ],
    accounts: INVENTED_ACCOUNTS.map((account, index) => ({
      ...own,
      id: account.id,
      name: account.name,
      type: account.type,
      starting_balance_cents: account.startingBalanceCents,
      sort_order: index + 1,
      archived_at: null,
    })),
    categories: INVENTED_CATEGORIES.map((category, index) => ({
      ...own,
      id: category.id,
      name: category.name,
      kind: category.kind,
      icon: category.icon,
      color: category.color,
      sort_order: index + 1,
      archived_at: null,
    })),
    transactions: getInventedHistory(TODAY).map((entry) => ({
      ...own,
      id: entry.id,
      type: entry.type,
      amount_cents: entry.amountCents,
      date: entry.date,
      title: entry.title,
      note: entry.note,
      account_id: entry.accountId,
      category_id: entry.type === 'transfer' ? null : entry.categoryId,
      to_account_id: entry.type === 'transfer' ? entry.toAccountId : null,
      source: 'manual',
      recurring_rule_id: null,
      recurring_date: null,
      deleted_at: null,
    })),
    recurring_rules: [],
    bookmarks: [],
    budgets: [],
    splitwise_connections: [],
    splitwise_imports: [],
    splitwise_syncs: [],
    push_devices: [],
  };
}

export class FakeSupabase {
  isDown = false;
  /** The server's own date. Browser tests move it with their clock. */
  today = todayInBerlin();
  /** What the function that asks Splitwise answers. Tests replace it. */
  onSync: () => FakeResponse = () => failed(403, 'not_allowed');
  /** The most rows in one answer, as on the real server. */
  maxRows = 1000;
  tables = createTables();
  users: FakeUser[] = [
    {
      id: ANNA,
      email: 'anna@example.com',
      password: PASSWORD,
      passwordSet: true,
    },
    {
      id: BEN,
      email: 'ben@example.com',
      password: 'temporary-password',
      passwordSet: false,
    },
  ];
  private tokens = new Map<string, FakeUser>();

  /** Creates a session, as it is saved on the device. */
  createSession(user = this.users[0]) {
    if (!user) throw new Error('No such user');
    const token = `token-${user.id}-${this.tokens.size}`;
    this.tokens.set(token, user);
    return {
      access_token: token,
      refresh_token: token,
      token_type: 'bearer',
      expires_in: 3600,
      user: this.describe(user),
    };
  }

  endAllSessions() {
    this.tokens.clear();
  }

  /** The rows of one table, as they are saved. */
  rows(table: string): Row[] {
    return this.tables[table] ?? [];
  }

  private describe(user: FakeUser) {
    return {
      id: user.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: user.email,
      app_metadata: {},
      user_metadata: { password_set: user.passwordSet },
      created_at: '2026-01-01T00:00:00Z',
    };
  }

  handle(request: FakeRequest): FakeResponse {
    if (this.isDown) return { status: 503, body: { message: 'Down' } };
    const url = new URL(request.url);
    const data: unknown = request.body ? JSON.parse(request.body) : {};
    const [, area = '', , ...path] = url.pathname.split('/');
    const user = this.tokens.get(request.authorization.replace('Bearer ', ''));

    if (area === 'auth') {
      return this.handleAuth(request, url, data as Record<string, string>);
    }
    if (!user) return failed(401, 'PGRST301');
    if (area === 'functions') return this.onSync();
    if (path[0] === 'rpc') return this.handleFunction(user, path[1], data);
    return this.handleTable(user, request.method, path[0] ?? '', url, data);
  }

  private handleAuth(
    { method, authorization }: FakeRequest,
    { pathname, searchParams }: URL,
    data: Record<string, string>,
  ): FakeResponse {
    const refused = (status: number, code: string) => ({
      status,
      body: { error_code: code, message: code },
    });
    if (pathname === '/auth/v1/token') {
      const user =
        searchParams.get('grant_type') === 'password'
          ? this.users.find(
              (u) => u.email === data.email && u.password === data.password,
            )
          : this.tokens.get(data.refresh_token ?? '');
      return user
        ? { status: 200, body: this.createSession(user) }
        : refused(400, 'invalid_credentials');
    }
    const token = authorization.replace('Bearer ', '');
    const user = this.tokens.get(token);
    if (!user) return refused(403, 'session_not_found');

    if (method === 'PUT') {
      if (data.password === user.password) return refused(422, 'same_password');
      user.password = data.password ?? user.password;
      user.passwordSet = true;
      return { status: 200, body: this.describe(user) };
    }
    const isAll = searchParams.get('scope') === 'global';
    for (const [key, owner] of this.tokens) {
      if (key === token || (isAll && owner === user)) this.tokens.delete(key);
    }
    return done;
  }

  private handleFunction(
    user: FakeUser,
    name: string | undefined,
    data: unknown,
  ): FakeResponse {
    const args = data as Record<string, string> & { ids?: string[] };
    const isOwn = (row: Row) => row.user_id === user.id;
    switch (name) {
      case 'set_up_user':
        this.insert(user, 'settings', {
          id: 'settings-ben',
          display_name: args.display_name ?? '',
          month_start_day: 1,
          theme: 'light',
          last_account_id: null,
          last_backup_at: null,
        });
        this.insert(user, 'accounts', {
          id: 'ben-bank',
          name: 'Bank',
          type: 'bank',
          starting_balance_cents: 0,
          sort_order: 1,
          archived_at: null,
        });
        this.insert(user, 'categories', {
          id: 'ben-rent',
          name: 'Rent',
          kind: 'expense',
          icon: 'home',
          color: 'teal',
          sort_order: 1,
          archived_at: null,
        });
        return done;
      case 'delete_my_user':
        this.users = this.users.filter((other) => other !== user);
        this.endAllSessions();
        return done;
      case 'order_accounts':
      case 'order_categories':
        for (const row of this.rows(name.replace('order_', '')).filter(isOwn)) {
          row.sort_order = (args.ids ?? []).indexOf(String(row.id)) + 1;
        }
        return done;
      case 'merge_category':
        for (const row of [
          ...this.rows('transactions'),
          ...this.rows('recurring_rules'),
          ...this.rows('bookmarks'),
          ...this.rows('budgets'),
        ].filter(isOwn)) {
          if (row.category_id === args.from_id) {
            row.category_id = args.into_id ?? null;
          }
        }
        this.tables.categories = this.rows('categories').filter(
          (row) => row.id !== args.from_id,
        );
        return done;
      case 'add_due_entries':
        return { status: 200, body: this.addDueEntries(user) };
      case 'approve_import':
        return this.approveImport(user, args);
      case 'review_import':
        for (const row of this.rows('splitwise_imports').filter(isOwn)) {
          if (row.id !== args.import_id) continue;
          if (args.decision === 'ignore') row.status = 'ignored';
          if (args.decision === 'checked') row.reason = null;
          if (args.decision === 'bring_back') {
            row.status = row.reason === null ? 'pending' : 'unsupported';
            row.transaction_id = null;
          }
        }
        return done;
      case 'disconnect_splitwise': {
        for (const row of this.rows('splitwise_connections').filter(isOwn)) {
          row.is_connected = false;
          row.last_sync_at = null;
        }
        const isKept = (row: Row) =>
          !isOwn(row) || !(data as { delete_entries: boolean }).delete_entries;
        this.tables.splitwise_imports =
          this.rows('splitwise_imports').filter(isKept);
        this.tables.transactions = this.rows('transactions').filter(
          (row) => isKept(row) || row.source !== 'splitwise',
        );
        return done;
      }
      case 'restore_backup':
        return this.restore(user, data as { backup: BackupContent });
      default:
        return failed(404, `No function ${name ?? ''}`);
    }
  }

  /** Like approve_import() in the database. */
  private approveImport(user: FakeUser, args: Record<string, string>) {
    const item = this.rows('splitwise_imports').find(
      ({ id }) => id === args.import_id,
    );
    if (item?.status !== 'pending') return failed(400, 'PF001');
    this.insert(user, 'transactions', {
      id: args.entry_id ?? '',
      type: 'expense',
      amount_cents: item.amount_cents ?? 0,
      date: item.date ?? '',
      title: item.title ?? '',
      note: args.entry_note ?? '',
      account_id: args.account ?? null,
      category_id: args.category ?? null,
      to_account_id: null,
      source: 'splitwise',
      recurring_rule_id: null,
      recurring_date: null,
      deleted_at: null,
    });
    item.status = 'approved';
    item.transaction_id = args.entry_id ?? null;
    return done;
  }

  /** Like the trigger protect_imported_entry() in the database. */
  private followEntry(entry: Row) {
    for (const item of this.rows('splitwise_imports')) {
      if (entry.source === 'splitwise' && item.transaction_id === entry.id) {
        item.status = entry.deleted_at ? 'ignored' : 'approved';
      }
    }
  }

  /** Like add_due_entries() in the database. */
  private addDueEntries(user: FakeUser): number {
    const { today } = this;
    let added = 0;
    for (const rule of this.rows('recurring_rules')) {
      if (rule.user_id !== user.id || rule.paused) continue;
      let due = String(rule.next_date);
      while (due <= today && (!rule.end_date || due <= String(rule.end_date))) {
        const isThere = this.rows('transactions').some(
          (row) =>
            row.recurring_rule_id === rule.id && row.recurring_date === due,
        );
        if (!isThere) {
          added += 1;
          this.insert(user, 'transactions', {
            id: `${String(rule.id).slice(0, 8)}-${due}`,
            type: rule.type ?? '',
            amount_cents: rule.amount_cents ?? 0,
            date: due,
            title: rule.title ?? '',
            note: rule.note ?? '',
            account_id: rule.account_id ?? null,
            category_id: rule.category_id ?? null,
            to_account_id: rule.to_account_id ?? null,
            source: 'recurring',
            recurring_rule_id: rule.id ?? null,
            recurring_date: due,
            deleted_at: null,
          });
        }
        due = occurrenceFrom(
          String(rule.start_date),
          rule.frequency as Frequency,
          addDays(due, 1),
        );
      }
      rule.next_date = due;
    }
    return added;
  }

  private restore(user: FakeUser, { backup }: { backup: BackupContent }) {
    for (const table of RESTORED) {
      const others = this.rows(table).filter((r) => r.user_id !== user.id);
      this.tables[table] = others;
      for (const row of backup[table]) {
        this.insert(user, table, {
          ...row,
          ...(table === 'transactions' && { deleted_at: null }),
        });
      }
    }
    const settings = this.rows('settings').find((r) => r.user_id === user.id);
    const { display_name, month_start_day, theme, last_account_id } =
      backup.settings;
    if (settings) {
      Object.assign(settings, {
        display_name,
        month_start_day,
        theme,
        last_account_id,
      });
    }
    return done;
  }

  private insert(user: FakeUser, table: string, row: Row) {
    this.rows(table).push({
      user_id: user.id,
      created_at: new Date().toISOString(),
      ...row,
    });
  }

  private handleTable(
    user: FakeUser,
    method: string,
    table: string,
    { searchParams }: URL,
    data: unknown,
  ): FakeResponse {
    const filters = [...searchParams].filter(
      ([key]) => !['select', 'order', 'limit', 'columns'].includes(key),
    );
    const matches = (row: Row) =>
      row.user_id === user.id &&
      filters.every(([key, filter]) => {
        const [operator, ...rest] = filter.split('.');
        const wanted = rest.join('.');
        const value = row[key] ?? null;
        if (operator === 'is') return value === null;
        if (operator === 'gt') return String(value) > wanted;
        return String(value) === wanted;
      });
    const found = this.rows(table).filter(matches);

    switch (method) {
      case 'GET': {
        const order = (searchParams.get('order') ?? 'id')
          .split(',')
          .map((part) => part.split('.')[0] ?? '');
        const sorted = found.sort((a, b) => {
          for (const key of order) {
            const [x, y] = [a[key] ?? '', b[key] ?? ''];
            if (x !== y) return x < y ? -1 : 1;
          }
          return 0;
        });
        const limit = Number(searchParams.get('limit') ?? this.maxRows);
        const page = sorted.slice(0, Math.min(limit, this.maxRows));
        return {
          status: 200,
          body: page,
          headers: {
            'content-range': `0-${page.length - 1}/${found.length}`,
          },
        };
      }
      case 'POST':
        for (const row of [data].flat() as Row[]) {
          const existing = this.rows(table).find((other) =>
            table === 'budgets'
              ? other.user_id === user.id &&
                other.category_id === row.category_id &&
                other.month === row.month
              : other.id === row.id,
          );
          if (existing) {
            Object.assign(existing, row);
            this.followEntry(existing);
          } else {
            // The defaults of the database.
            const extra: Row =
              table === 'transactions'
                ? {
                    source: 'manual',
                    recurring_rule_id: null,
                    recurring_date: null,
                  }
                : {};
            this.insert(user, table, { ...extra, ...row });
          }
        }
        return { status: 201, body: null };
      case 'PATCH':
        for (const row of found) {
          Object.assign(row, data);
          if (table === 'transactions') this.followEntry(row);
        }
        return done;
      case 'DELETE': {
        const isUsed = [
          ...this.rows('transactions'),
          ...this.rows('recurring_rules'),
          ...this.rows('bookmarks'),
        ].some((entry) =>
          found.some(
            ({ id }) =>
              id === entry.account_id ||
              id === entry.to_account_id ||
              id === entry.category_id,
          ),
        );
        if (isUsed) return failed(409, '23503');
        this.tables[table] = this.rows(table).filter(
          (row) => !found.includes(row),
        );
        return done;
      }
      default:
        return failed(405, method);
    }
  }
}
