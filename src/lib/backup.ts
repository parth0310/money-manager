import { z } from 'zod';

const VERSION = 1;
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
        id,
        type: z.enum(['expense', 'income', 'transfer']),
        amount_cents: z.int().min(1).max(1_000_000_000),
        date,
        title: z.string().max(80),
        note: z.string().max(500),
        category_id: id.nullable(),
        account_id: id,
        to_account_id: id.nullable(),
        source: z.enum(['manual', 'splitwise', 'recurring']),
        created_at: time,
      }),
    ),
  })
  .refine(isConsistent);

export type Backup = z.infer<typeof backupSchema>;

/** Every link must lead to something that is in the same file. */
function isConsistent(backup: {
  settings: { last_account_id: string | null };
  accounts: { id: string }[];
  categories: { id: string; kind: string }[];
  transactions: {
    id: string;
    type: string;
    category_id: string | null;
    account_id: string;
    to_account_id: string | null;
  }[];
}): boolean {
  const { settings, accounts, categories, transactions } = backup;
  const accountIds = new Set(accounts.map((account) => account.id));
  const kinds = new Map(categories.map((item) => [item.id, item.kind]));
  const { last_account_id: last } = settings;
  return (
    accountIds.size === accounts.length &&
    kinds.size === categories.length &&
    new Set(transactions.map((entry) => entry.id)).size ===
      transactions.length &&
    (last === null || accountIds.has(last)) &&
    transactions.every((entry) => {
      const { type, category_id: category, to_account_id: to } = entry;
      if (!accountIds.has(entry.account_id)) return false;
      return type === 'transfer'
        ? category === null &&
            to !== null &&
            to !== entry.account_id &&
            accountIds.has(to)
        : category !== null && to === null && kinds.get(category) === type;
    })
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
  const result = backupSchema.safeParse(content);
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
