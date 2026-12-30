// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest';
import { convertExpense } from './convert.ts';
import { handleSync } from './handler.ts';
import { readExpenses, SyncProblem } from './splitwise.ts';

const ME = 7;
const FRIEND = 8;

/** An invented expense. Shares are written as [paid, owed]. */
const expense = (
  mine: [string, string] | null,
  friends: [string, string],
  more: object = {},
) => ({
  id: 1,
  description: 'Pizza',
  cost: '100.0',
  currency_code: 'EUR',
  date: '2027-01-10T12:00:00Z',
  updated_at: '2027-01-10T13:00:00Z',
  deleted_at: null,
  payment: false,
  users: [
    ...(mine
      ? [{ user_id: ME, paid_share: mine[0], owed_share: mine[1] }]
      : []),
    { user_id: FRIEND, paid_share: friends[0], owed_share: friends[1] },
  ],
  ...more,
});
const paidByMe = expense(['100.0', '2.0'], ['0.0', '98.0']);

test('I pay 100 € and my share is 2 €: 2 € are my expense', () => {
  expect(convertExpense(paidByMe, ME)).toEqual({
    kind: 'share',
    external_id: 1,
    external_updated_at: '2027-01-10T13:00:00Z',
    date: '2027-01-10',
    title: 'Pizza',
    amount_cents: 200,
    reason: null,
  });
});

test('a friend pays 16 € and my share is 6 €: 6 € are my expense', () => {
  expect(
    convertExpense(expense(['0.0', '6'], ['16', '10'], { cost: '16' }), ME),
  ).toMatchObject({ kind: 'share', amount_cents: 600 });
});

test.each([
  ['a repayment', { ...paidByMe, payment: true }],
  ['a deleted expense', { ...paidByMe, deleted_at: '2027-01-11T00:00:00Z' }],
  ['an expense of others', expense(null, ['100', '100'])],
  ['an expense I only paid for', expense(['100', '0.0'], ['0', '100'])],
])('%s is not imported', (_name, item) => {
  expect(convertExpense(item, ME).kind).toBe('gone');
});

test('several payers and other currencies wait for a decision', () => {
  expect(convertExpense(expense(['10', '20'], ['90', '80']), ME)).toMatchObject(
    {
      kind: 'unsupported',
      reason: 'several_payers',
      amount_cents: 2000,
    },
  );
  expect(
    convertExpense({ ...paidByMe, currency_code: 'USD' }, ME),
  ).toMatchObject({
    kind: 'unsupported',
    reason: 'currency',
    amount_cents: null,
  });
});

test('reads amounts exactly, and dates as in Berlin', () => {
  const read = (owed: string, date = '2027-01-10T12:00:00Z') =>
    convertExpense(expense(['100', owed], ['0', '0'], { date }), ME);
  expect(read('19.99')).toMatchObject({ amount_cents: 1999 });
  expect(read('4.5')).toMatchObject({ amount_cents: 450 });
  expect(read('0.07')).toMatchObject({ amount_cents: 7 });
  expect(read('1', '2027-01-10T23:30:00Z')).toMatchObject({
    date: '2027-01-11',
  });
  expect(() => read('1.234')).toThrow();
  expect(() => read('1,50')).toThrow();
  expect(() => read('-1')).toThrow();
});

test('a long description is shortened without breaking an emoji', () => {
  const change = convertExpense(
    { ...paidByMe, description: '🍕'.repeat(100) },
    ME,
  );
  expect(change).toMatchObject({ title: '🍕'.repeat(80) });
});

/** Answers like Splitwise, three expenses at a time. */
function pretendServer(all: object[], before: (() => Response)[] = []) {
  const requests: { method: string; url: URL; body: string }[] = [];
  const waits: number[] = [];
  let connection: object | null = {
    user_id: 'anna',
    start_date: '2027-01-01',
    is_connected: true,
    last_sync_at: null,
  };
  const send = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    requests.push({ method: request.method, url, body: await request.text() });
    if (url.hostname === 'secure.splitwise.com') {
      const first = before.shift();
      if (first) return first();
      if (url.pathname.endsWith('get_current_user')) {
        return Response.json({ user: { id: ME } });
      }
      const offset = Number(url.searchParams.get('offset'));
      return Response.json({ expenses: all.slice(offset, offset + 3) });
    }
    if (url.pathname === '/auth/v1/user') {
      return request.headers.get('authorization') === 'Bearer good'
        ? Response.json({ id: 'anna' })
        : Response.json({ code: 'bad_jwt', message: 'x' }, { status: 401 });
    }
    if (url.pathname.endsWith('splitwise_connections')) {
      return Response.json(connection ? [connection] : []);
    }
    if (url.pathname.endsWith('rpc/scheduled_sync_connection')) {
      const { body } = requests.at(-1) ?? { body: '' };
      const isRight =
        body === '{"token":"right"}' &&
        request.headers.get('apikey') === 'secret';
      return Response.json(isRight && connection ? [connection] : []);
    }
    return Response.json({ added: 1 });
  };
  vi.stubGlobal('fetch', send);
  const tools = {
    fetch: send,
    wait: (seconds: number) => {
      waits.push(seconds);
      return Promise.resolve();
    },
  };
  const run = (
    token = 'good',
    splitwiseKey: string | undefined = 'sw-key',
    headers: Record<string, string> = { Authorization: `Bearer ${token}` },
  ) =>
    handleSync(
      new Request('https://functions.test', {
        method: 'POST',
        headers,
      }),
      {
        ...tools,
        supabaseUrl: 'https://supabase.test',
        publishableKey: 'public',
        secretKey: 'secret',
        splitwiseKey,
      },
    );
  return {
    run,
    tools,
    waits,
    requests,
    toSplitwise: () =>
      requests.filter(({ url }) => url.hostname === 'secure.splitwise.com'),
    saved: () =>
      requests
        .filter(({ url }) => url.pathname.endsWith('rpc/apply_splitwise'))
        .map(({ body }) => JSON.parse(body) as Record<string, unknown>),
    setConnection: (next: object | null) => {
      connection = next;
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const many = Array.from({ length: 7 }, (_, index) => ({
  ...paidByMe,
  id: index + 1,
}));

test('loads every page and only ever reads from Splitwise', async () => {
  const server = pretendServer([...many, { id: 'broken' }]);
  const answer = await server.run();
  expect(answer.status).toBe(200);
  const [saved] = server.saved();
  expect(saved).toMatchObject({ target_user: 'anna', failed_count: 1 });
  expect(saved?.changes).toHaveLength(7);
  expect(new Set(server.toSplitwise().map(({ method }) => method))).toEqual(
    new Set(['GET']),
  );
  expect(server.toSplitwise()[1]?.url.searchParams.get('dated_after')).toBe(
    '2026-12-31T00:00:00.000Z',
  );
});

test('later syncs ask only for changes, with an overlap', async () => {
  const server = pretendServer([]);
  server.setConnection({
    user_id: 'anna',
    start_date: '2027-01-01',
    is_connected: true,
    last_sync_at: '2027-02-01T12:00:00+00:00',
  });
  await server.run();
  const { searchParams } = server.toSplitwise()[1]?.url ?? new URL('x:');
  expect(searchParams.get('updated_after')).toBe('2027-02-01T11:00:00.000Z');
  expect(searchParams.has('dated_after')).toBe(false);
});

test('nobody else can start a sync', async () => {
  const server = pretendServer(many);
  expect((await server.run('stolen')).status).toBe(401);
  server.setConnection(null);
  expect((await server.run()).status).toBe(403);
  server.setConnection({ start_date: '2027-01-01', is_connected: false });
  expect((await server.run()).status).toBe(409);
  expect(server.toSplitwise()).toEqual([]);
  expect(server.saved()).toEqual([]);
});

test('the schedule can start a sync with its own token', async () => {
  const server = pretendServer(many);
  const answer = await server.run('', 'sw-key', {
    'x-schedule-token': 'right',
  });
  expect(answer.status).toBe(200);
  expect(server.saved()).toMatchObject([{ target_user: 'anna' }]);
});

test('a wrong token, or none at all, starts nothing', async () => {
  const server = pretendServer(many);
  const run = async (headers: Record<string, string>) =>
    (await server.run('', 'sw-key', headers)).status;
  expect(await run({ 'x-schedule-token': 'wrong' })).toBe(403);
  // A wrong token is not rescued by anything else.
  expect(
    await run({ 'x-schedule-token': 'wrong', Authorization: 'Bearer good' }),
  ).toBe(403);
  expect(await run({})).toBe(401);
  server.setConnection({ start_date: '2027-01-01', is_connected: false });
  expect(await run({ 'x-schedule-token': 'right' })).toBe(409);
  expect(server.toSplitwise()).toEqual([]);
});

const status = (code: number, headers = {}) =>
  new Response('{}', { status: code, headers });

test('waits longer and longer when Splitwise is busy', async () => {
  const server = pretendServer(many, [
    () => status(429),
    () => status(503),
    () => {
      throw new TypeError('fetch failed');
    },
    () => status(429, { 'retry-after': '15' }),
  ]);
  expect((await server.run()).status).toBe(200);
  expect(server.waits).toEqual([1, 2, 4, 15]);
});

test('gives up in the end, and says why', async () => {
  const busy = pretendServer(
    many,
    Array.from({ length: 5 }, () => () => status(429)),
  );
  const answer = await busy.run();
  expect(await answer.json()).toEqual({ code: 'too_many_requests' });
  expect(busy.saved()).toMatchObject([
    { changes: [], sync_problem: 'too_many_requests' },
  ]);

  const refused = pretendServer(many, [() => status(401)]);
  expect(await (await refused.run()).json()).toEqual({ code: 'key_refused' });
  expect(refused.waits).toEqual([]);
});

test('a missing key is explained, not guessed', async () => {
  const server = pretendServer(many);
  expect(await (await server.run('good', '')).json()).toEqual({
    code: 'key_refused',
  });
});

test('an answer that cannot be understood saves nothing', async () => {
  const server = pretendServer(many, [() => Response.json({ nothing: 1 })]);
  await expect(
    readExpenses({ dated_after: 'x' }, 'key', server.tools),
  ).rejects.toBeInstanceOf(SyncProblem);
});
