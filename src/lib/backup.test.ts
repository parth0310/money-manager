import { expect, test } from 'vitest';
import { FakeSupabase } from '../test/fakeSupabase';
import { createBackup, isBackupDue, parseBackup, type Backup } from './backup';

const MADE_AT = '2026-12-29T12:00:00.000Z';

function newBackup(): Backup {
  const { tables } = new FakeSupabase();
  const text = createBackup(
    { ...tables, settings: tables.settings?.[0] },
    MADE_AT,
  );
  const { backup } = parseBackup(text) as { backup: Backup };
  return backup;
}

test('a new backup can be read again and holds everything', () => {
  const backup = newBackup();
  const { tables } = new FakeSupabase();
  expect(backup.created_at).toBe(MADE_AT);
  expect(backup.settings.display_name).toBe('Anna');
  for (const table of ['transactions', 'accounts', 'categories'] as const) {
    expect(backup[table]).toHaveLength(tables[table]?.length ?? -1);
  }
});

test('the owner of the data is not part of the file', () => {
  expect(JSON.stringify(newBackup())).not.toContain('user_id');
});

test.each(['', 'hello', '[]', '{}', 'null', '{"app":"other","version":1}'])(
  'refuses %j, which is not a backup',
  (text) => {
    expect(parseBackup(text).problem).toContain('not a Pfennig backup');
  },
);

test('still reads a backup from before repeating entries existed', () => {
  const backup = newBackup();
  const old = {
    ...backup,
    version: 1,
    recurring_rules: undefined,
    bookmarks: undefined,
    budgets: undefined,
    splitwise_imports: undefined,
    transactions: backup.transactions.map((entry) => ({
      ...entry,
      recurring_rule_id: undefined,
      recurring_date: undefined,
    })),
  };
  expect(parseBackup(JSON.stringify(old))).toEqual({ backup });
  expect(parseBackup(JSON.stringify({ ...old, version: 2 })).problem).toContain(
    'damaged',
  );
});

test('still reads a backup from before Splitwise', () => {
  const backup = newBackup();
  const old = { ...backup, splitwise_imports: undefined };
  expect(parseBackup(JSON.stringify({ ...old, version: 2 }))).toEqual({
    backup,
  });
  expect(parseBackup(JSON.stringify(old)).problem).toContain('damaged');
});

test('explains that a newer backup needs a newer app', () => {
  const text = JSON.stringify({ ...newBackup(), version: 4 });
  expect(parseBackup(text).problem).toContain('newer version');
});

const firstEntry = (backup: Backup) => {
  const entry = backup.transactions.find(({ type }) => type === 'expense');
  if (!entry) throw new Error('No expense');
  return entry;
};

test.each<[string, (backup: Backup) => void]>([
  [
    'a budget for income',
    (b) =>
      b.budgets.push({
        category_id: b.categories.find((c) => c.kind === 'income')?.id ?? '',
        month: '2026-01-01',
        limit_cents: 100,
      }),
  ],
  [
    'a link to an unknown repeating entry',
    (b) => (firstEntry(b).recurring_rule_id = 'gone'),
  ],
  [
    'an expense from Splitwise without its entry',
    (b) =>
      b.splitwise_imports.push({
        id: 'one',
        external_id: 1,
        external_updated_at: MADE_AT,
        date: '2027-01-10',
        title: 'Pizza',
        amount_cents: 200,
        status: 'approved',
        reason: null,
        transaction_id: 'gone',
        created_at: MADE_AT,
      }),
  ],
  ['a missing part', (b) => Reflect.deleteProperty(b, 'accounts')],
  ['half a cent', (b) => (firstEntry(b).amount_cents = 10.5)],
  ['a negative amount', (b) => (firstEntry(b).amount_cents = -100)],
  ['an impossible date', (b) => (firstEntry(b).date = '2026-02-30')],
  ['an unknown account', (b) => (firstEntry(b).account_id = 'gone')],
  ['an unknown category', (b) => (firstEntry(b).category_id = 'gone')],
  ['an income category on an expense', (b) => (firstEntry(b).type = 'income')],
  ['an entry twice', (b) => b.transactions.push(firstEntry(b))],
  [
    'a transfer to the same account',
    (b) => {
      const { account_id: from } = firstEntry(b);
      Object.assign(firstEntry(b), {
        type: 'transfer',
        category_id: null,
        to_account_id: from,
      });
    },
  ],
])('refuses a file with %s', (_name, damage) => {
  const backup = newBackup();
  damage(backup);
  expect(parseBackup(JSON.stringify(backup)).problem).toContain('damaged');
});

test('reminds after 30 days, counted from the start or the last backup', () => {
  const now = new Date('2026-12-31T12:00:00Z');
  const due = (startedAt: string | null, lastBackupAt: string | null) =>
    isBackupDue({ startedAt, lastBackupAt }, now);
  expect(due('2026-12-20T00:00:00Z', null)).toBe(false);
  expect(due('2026-11-20T00:00:00Z', null)).toBe(true);
  expect(due('2026-01-01T00:00:00Z', '2026-12-10T00:00:00Z')).toBe(false);
  expect(due('2026-01-01T00:00:00Z', '2026-11-30T00:00:00Z')).toBe(true);
  expect(due(null, null)).toBe(false);
});
