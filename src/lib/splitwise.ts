import type { IsoDate } from './dates';

export const IMPORT_STATUSES = [
  'pending',
  'approved',
  'ignored',
  'deleted',
  'unsupported',
] as const;

/** One expense from Splitwise. */
export interface Import {
  id: string;
  date: IsoDate;
  title: string;
  /** The user's own share. Empty when it is not in euros. */
  amountCents: number | null;
  status: (typeof IMPORT_STATUSES)[number];
  /** Why it cannot be imported by itself. */
  reason: 'currency' | 'several_payers' | null;
  /** The entry it became. */
  entryId: string | null;
}

export const REASONS = {
  currency: 'Not in euros',
  several_payers: 'You and somebody else paid',
};

export interface SyncCounts {
  added: number;
  updated: number;
  deleted: number;
  failed: number;
}

export interface Sync extends SyncCounts {
  id: string;
  finishedAt: string;
  notImported: number;
  problem: string | null;
}

export interface SplitwiseState {
  /** Older expenses are never imported. */
  startDate: IsoDate;
  isConnected: boolean;
  lastSyncAt: string | null;
  /** Newest first. */
  syncs: Sync[];
}

/** What to do when a sync fails, by the code the server sends. */
export const SYNC_PROBLEMS: Record<string, string> = {
  key_refused:
    'Splitwise did not accept the key. Check SPLITWISE_API_KEY in Supabase.',
  too_many_requests:
    'Splitwise received too many requests. Try again in a few minutes.',
  splitwise_unavailable: 'Splitwise is not responding. Try again later.',
  sync_failed: 'The sync did not work, and nothing was changed. Try again.',
  not_allowed: 'Splitwise is not available for this account.',
  not_connected: 'Splitwise is not connected.',
};

export function describeCounts(counts: SyncCounts): string {
  const parts = [
    [counts.added, 'new'],
    [counts.updated, 'updated'],
    [counts.deleted, 'deleted'],
    [counts.failed, 'failed'],
  ] as const;
  const found = parts.filter(([count]) => count > 0);
  return found.length > 0
    ? found.map(([count, name]) => `${count} ${name}`).join(', ')
    : 'Nothing new';
}

export function reviewed(
  item: Import,
  decision: 'ignore' | 'bring_back' | 'checked',
): Import {
  switch (decision) {
    case 'ignore':
      return { ...item, status: 'ignored' };
    case 'bring_back':
      return {
        ...item,
        status: item.reason ? 'unsupported' : 'pending',
        entryId: null,
      };
    case 'checked':
      return { ...item, reason: null };
  }
}
