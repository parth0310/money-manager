import { z } from 'zod';

const BASE_URL = 'https://secure.splitwise.com/api/v3.0/';
const PAGE_SIZE = 100;
/** Far more than anyone has. Stops an endless loop if paging ever breaks. */
const MAX_PAGES = 200;
const RETRY_SECONDS = [1, 2, 4, 8];
const MAX_WAIT_SECONDS = 20;

/** The code is shown to the user as a sentence, and contains no data. */
export class SyncProblem extends Error {
  override name = 'SyncProblem';
  code: 'key_refused' | 'too_many_requests' | 'splitwise_unavailable';
  constructor(code: SyncProblem['code']) {
    super(code);
    this.code = code;
  }
}

export interface Tools {
  fetch: typeof fetch;
  wait: (seconds: number) => Promise<void>;
}

/** Reads from Splitwise. There is no function that writes, on purpose. */
async function read(
  path: string,
  params: Record<string, string>,
  apiKey: string,
  { fetch, wait }: Tools,
): Promise<unknown> {
  const url = new URL(path, BASE_URL);
  url.search = new URLSearchParams(params).toString();
  let problem: SyncProblem['code'] = 'splitwise_unavailable';
  for (const delay of [...RETRY_SECONDS, null]) {
    let asked = 0;
    try {
      const answer = await fetch(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(20_000),
      });
      if (answer.ok) return await answer.json();
      await answer.body?.cancel();
      if (answer.status === 401 || answer.status === 403) {
        throw new SyncProblem('key_refused');
      }
      if (answer.status !== 429 && answer.status < 500) break;
      problem =
        answer.status === 429 ? 'too_many_requests' : 'splitwise_unavailable';
      asked = Number(answer.headers.get('retry-after')) || 0;
    } catch (error) {
      if (error instanceof SyncProblem) throw error;
      // No connection, or no answer in time.
      problem = 'splitwise_unavailable';
    }
    if (delay === null || asked > MAX_WAIT_SECONDS) break;
    await wait(Math.max(delay, asked));
  }
  throw new SyncProblem(problem);
}

function understand<T>(schema: z.ZodType<T>, answer: unknown): T {
  const result = schema.safeParse(answer);
  if (!result.success) throw new SyncProblem('splitwise_unavailable');
  return result.data;
}

export async function readUserId(apiKey: string, tools: Tools) {
  const answer = await read('get_current_user', {}, apiKey, tools);
  return understand(z.object({ user: z.object({ id: z.int() }) }), answer).user
    .id;
}

/** Every matching expense. The filter is either a date or a last change. */
export async function readExpenses(
  filter: { dated_after: string } | { updated_after: string },
  apiKey: string,
  tools: Tools,
): Promise<unknown[]> {
  const expenses: unknown[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const answer = await read(
      'get_expenses',
      {
        ...filter,
        limit: String(PAGE_SIZE),
        offset: String(expenses.length),
      },
      apiKey,
      tools,
    );
    const found = understand(
      z.object({ expenses: z.array(z.unknown()) }),
      answer,
    ).expenses;
    // Splitwise may send fewer than asked for, so only an empty page is the end.
    if (found.length === 0) return expenses;
    expenses.push(...found);
  }
  throw new SyncProblem('splitwise_unavailable');
}
