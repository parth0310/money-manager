import { createClient } from '@supabase/supabase-js';
import { convertExpense, type Change } from './convert.ts';
import {
  readExpenses,
  readUserId,
  SyncProblem,
  type Tools,
} from './splitwise.ts';

export interface Config extends Tools {
  supabaseUrl: string;
  publishableKey: string;
  secretKey: string;
  splitwiseKey: string | undefined;
}

const HOUR = 3_600_000;

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST',
};

const answer = (status: number, body: object) =>
  Response.json(body, { status, headers });
const refuse = (status: number, code: string) => answer(status, { code });

interface Connection {
  start_date: string;
  is_connected: boolean;
  last_sync_at: string | null;
}

/** A small overlap makes sure that nothing falls between two syncs. */
function filterSince({ start_date, last_sync_at }: Connection) {
  return last_sync_at
    ? {
        updated_after: new Date(Date.parse(last_sync_at) - HOUR).toISOString(),
      }
    : {
        dated_after: new Date(
          Date.parse(`${start_date}T00:00:00Z`) - 24 * HOUR,
        ).toISOString(),
      };
}

function convertAll(expenses: unknown[], userId: number) {
  // The same expense can be on two pages if something changes meanwhile.
  const changes = new Map<number, Change>();
  let failed = 0;
  for (const expense of expenses) {
    try {
      const change = convertExpense(expense, userId);
      const known = changes.get(change.external_id);
      if (
        !known ||
        Date.parse(known.external_updated_at) <=
          Date.parse(change.external_updated_at)
      ) {
        changes.set(change.external_id, change);
      }
    } catch {
      // Nothing about the expense is logged, because it is private.
      failed += 1;
    }
  }
  return { changes: [...changes.values()], failed };
}

/** Copies new and changed expenses from Splitwise for the owner of the key. */
export async function handleSync(
  request: Request,
  config: Config,
): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  if (request.method !== 'POST') return refuse(405, 'wrong_method');
  const startedAt = new Date().toISOString();
  const token = (request.headers.get('Authorization') ?? '').replace(
    /^Bearer /i,
    '',
  );
  const auth = { persistSession: false, autoRefreshToken: false };
  // Acts as the person who asks, so the database shows only their own rows.
  const caller = createClient(config.supabaseUrl, config.publishableKey, {
    auth,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: signedIn } = await caller.auth.getUser(token);
  if (!signedIn.user) return refuse(401, 'session_not_found');
  const userId = signedIn.user.id;

  const { data: connection, error } = await caller
    .from('splitwise_connections')
    .select('start_date, is_connected, last_sync_at')
    .eq('user_id', userId)
    .maybeSingle<Connection>();
  if (error) return refuse(500, 'sync_failed');
  if (!connection) return refuse(403, 'not_allowed');
  if (!connection.is_connected) return refuse(409, 'not_connected');

  const server = createClient(config.supabaseUrl, config.secretKey, { auth });
  const save = (changes: Change[], failed: number, problem: string | null) =>
    server.rpc('apply_splitwise', {
      target_user: userId,
      changes,
      failed_count: failed,
      synced_until: startedAt,
      sync_problem: problem,
    });

  try {
    if (!config.splitwiseKey) throw new SyncProblem('key_refused');
    const splitwiseId = await readUserId(config.splitwiseKey, config);
    const expenses = await readExpenses(
      filterSince(connection),
      config.splitwiseKey,
      config,
    );
    const { changes, failed } = convertAll(expenses, splitwiseId);
    const saved = await save(changes, failed, null);
    if (saved.error) {
      await save([], 0, 'sync_failed');
      return refuse(500, 'sync_failed');
    }
    return answer(200, saved.data as object);
  } catch (caught) {
    const code = caught instanceof SyncProblem ? caught.code : 'sync_failed';
    await save([], 0, code);
    return refuse(502, code);
  }
}
