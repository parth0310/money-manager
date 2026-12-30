import { z } from 'zod';
import { IMPORT_STATUSES } from './splitwise';

/**
 * Version 1 had no repeating entries, bookmarks and budgets.
 * Version 2 had no expenses from Splitwise.
 */
const VERSION = 3;
/** Far more than a lifetime of entries, but small enough for a phone. */
const MAX_BYTES = 20_000_000;

// Only a rough check: the database refuses anything that is not a real id.
const id = z.string().regex(/^[0-9a-z-]{1,36}$/);
const time = z.iso.datetime({ offset: true });
const order = z.int().min(-2_147_483_648).max(2_147_483_647);
const name = z.string().max(40).regex(/\S/);
const word = z.string().regex(/^[a-z]{1,20}$/);
const date = z.iso
  .date()
  .refine((value) => value >= '1900-01-01' && value <= '2200-12-31');

const cents = z.int().min(1).max(1_000_000_000);
const template = {
  id,
  type: z.enum(['expense', 'income', 'transfer']),
  amount_cents: cents,
  title: z.string().max(80),
  note: z.string().max(500),
  category_id: id.nullable(),
  account_id: id,
  to_account_id: id.nullable(),
  created_at: time,
};

const backupSchema = z
  .object({
    app: z.literal('pfennig'),
    version: z.literal(VERSION),
    created_at: time,
    settings: z.object({
      display_name: name,
      month_start_day: z.int().min(1).max(31),
      theme: z.enum(['light', 'dark', 'system']),
      last_account_id: id.nullable(),
      last_backup_at: time.nullable(),
      created_at: time,
    }),
    accounts: z.array(
      z.object({
        id,
        name,
        type: z.enum(['cash', 'bank', 'card', 'savings', 'other']),
        starting_balance_cents: z.int().min(-1_000_000_000).max(1_000_000_000),
        sort_order: order,
        archived_at: time.nullable(),
        created_at: time,
      }),
    ),
    categories: z.array(
      z.object({
        id,
        name,
        kind: z.enum(['expense', 'income']),
        icon: word,
        color: word,
        sort_order: order,
        archived_at: time.nullable(),
        created_at: time,
      }),
    ),
    transactions: z.array(
      z.object({
        ...template,
        date,
        source: z.enum(['manual', 'splitwise', 'recurring']),
        recurring_rule_id: id.nullable().default(null),
        recurring_date: date.nullable().default(null),
      }),
    ),
    recurring_rules: z.array(
      z.object({
        ...template,
        frequency: z.enum(['weekly', 'monthly', 'yearly']),
        start_date: date,
        next_date: z.iso.date(),
        end_date: date.nullable(),
        paused: z.boolean(),
      }),
    ),
    bookmarks: z.array(z.object(template)),
    budgets: z.array(
      z.object({
        category_id: id,
        month: date.refine((value) => value.endsWith('-01')),
        limit_cents: cents.nullable(),
      }),
    ),
    splitwise_imports: z.array(
      z.object({
        id,
        external_id: z.int().positive(),
        external_updated_at: time,
        date,
        title: z.string().max(160),
        amount_cents: cents.nullable(),
        status: z.enum(IMPORT_STATUSES),
        reason: z.enum(['currency', 'several_payers']).nullable(),
        transaction_id: id.nullable(),
        created_at: time,
      }),
    ),
  })
  .refine(isConsistent);

export type Backup = z.infer<typeof backupSchema>;

interface Link {
  type: string;
  category_id: string | null;
  account_id: string;
  to_account_id: string | null;
}

const areUnique = (values: readonly string[]) =>
  new Set(values).size === values.length;

/** Every link must lead to something that is in the same file. */
function isConsistent(backup: {
  settings: { last_account_id: string | null };
  accounts: { id: string }[];
  categories: { id: string; kind: string }[];
  transactions: (Link & {
    id: string;
    recurring_rule_id: string | null;
    recurring_date: string | null;
  })[];
  recurring_rules: (Link & {
    id: string;
    start_date: string;
    next_date: string;
  })[];
  bookmarks: (Link & { id: string })[];
  budgets: { category_id: string; month: string }[];
  splitwise_imports: {
    id: string;
    external_id: number;
    transaction_id: string | null;
  }[];
}): boolean {
  const { settings, accounts, categories, transactions } = backup;
  const { recurring_rules: rules, bookmarks, budgets } = backup;
  const { splitwise_imports: imports } = backup;
  const entryIds = new Set(transactions.map((entry) => entry.id));
  const accountIds = new Set(accounts.map((account) => account.id));
  const ruleIds = new Set(rules.map((rule) => rule.id));
  const kinds = new Map(categories.map((item) => [item.id, item.kind]));
  const { last_account_id: last } = settings;

  const hasValidLinks = (item: Link) => {
    const { type, category_id: category, to_account_id: to } = item;
    if (!accountIds.has(item.account_id)) return false;
    return type === 'transfer'
      ? category === null &&
          to !== null &&
          to !== item.account_id &&
          accountIds.has(to)
      : category !== null && to === null && kinds.get(category) === type;
  };

  return (
    [accounts, categories, transactions, rules, bookmarks, imports].every(
      (items) => areUnique(items.map((item) => item.id)),
    ) &&
    areUnique(imports.map((item) => String(item.external_id))) &&
    imports.every(
      ({ transaction_id: entry }) => entry === null || entryIds.has(entry),
    ) &&
    areUnique(budgets.map((b) => `${b.category_id} ${b.month}`)) &&
    areUnique(
      transactions
        .filter((entry) => entry.recurring_rule_id !== null)
        .map((entry) => `${entry.recurring_rule_id} ${entry.recurring_date}`),
    ) &&
    (last === null || accountIds.has(last)) &&
    [...transactions, ...rules, ...bookmarks].every(hasValidLinks) &&
    transactions.every(
      ({ recurring_rule_id: rule }) => rule === null || ruleIds.has(rule),
    ) &&
    rules.every((rule) => rule.next_date >= rule.start_date) &&
    budgets.every((budget) => kinds.get(budget.category_id) === 'expense')
  );
}

const DAMAGED = 'This backup file is damaged or incomplete.';

export type BackupResult =
  { backup: Backup; problem?: undefined } | { problem: string };

/** Checks everything before a backup is even offered for restoring. */
export function parseBackup(text: string): BackupResult {
  let content: unknown;
  try {
    content = JSON.parse(text);
  } catch {
    return { problem: 'This is not a Pfennig backup file.' };
  }
  const header = z
    .object({ app: z.literal('pfennig'), version: z.number() })
    .safeParse(content);
  if (!header.success) return { problem: 'This is not a Pfennig backup file.' };
  if (header.data.version > VERSION) {
    return {
      problem:
        'This backup was made by a newer version of the app. Update the app, then try again.',
    };
  }
  const result = backupSchema.safeParse({
    ...(header.data.version < 2 && {
      recurring_rules: [],
      bookmarks: [],
      budgets: [],
    }),
    ...(header.data.version < 3 && { splitwise_imports: [] }),
    ...(content as object),
    ...(header.data.version < VERSION && { version: VERSION }),
  });
  return result.success ? { backup: result.data } : { problem: DAMAGED };
}

export async function readBackupFile(file: File): Promise<BackupResult> {
  if (file.size > MAX_BYTES) {
    return { problem: 'This file is too large to be a Pfennig backup.' };
  }
  return parseBackup(await file.text());
}

/**
 * Turns the saved data into the text of a backup file. The text is checked
 * like any other file, so a backup that could not be restored is never made.
 */
export function createBackup(rows: object, createdAt: string): string {
  const text = JSON.stringify(
    { app: 'pfennig', version: VERSION, created_at: createdAt, ...rows },
    null,
    1,
  );
  const { problem } = parseBackup(text);
  if (problem) throw new Error(problem);
  return text;
}

const REMINDER_DAYS = 30;

/** Counts from the first day of use if there has never been a backup. */
export function isBackupDue(
  { lastBackupAt, startedAt }: BackupDates,
  now: Date,
): boolean {
  const since = lastBackupAt ?? startedAt;
  if (!since) return false;
  return now.getTime() - Date.parse(since) > REMINDER_DAYS * 86_400_000;
}

interface BackupDates {
  lastBackupAt: string | null;
  startedAt: string | null;
}
