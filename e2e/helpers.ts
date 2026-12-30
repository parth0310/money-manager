import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { FAKE_URL, FakeSupabase, TODAY } from '../src/test/fakeSupabase';

/** Answers every request to Supabase with the pretend server. */
export async function answerWithFakeSupabase(
  page: Page,
  server = new FakeSupabase(),
): Promise<FakeSupabase> {
  await page.route(`${FAKE_URL}/**`, async (route) => {
    const request = route.request();
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers':
        request.headers()['access-control-request-headers'] ?? '*',
      'access-control-allow-methods': '*',
    };
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }
    const {
      status,
      body,
      headers: extra,
    } = server.handle({
      method: request.method(),
      url: request.url(),
      authorization: request.headers().authorization ?? '',
      body: request.postData() ?? '',
    });
    await route.fulfill({
      status,
      headers: {
        ...headers,
        ...extra,
        'access-control-expose-headers': 'content-range',
        'content-type': 'application/json',
      },
      body: body === null ? '' : JSON.stringify(body),
    });
  });
  return server;
}

/** Opens the app as Anna, who has finished the first sign-in. */
export async function startSignedIn(
  page: Page,
  existing?: FakeSupabase,
): Promise<FakeSupabase> {
  const server = await answerWithFakeSupabase(page, existing);
  server.today = TODAY;
  await page.clock.setFixedTime(`${TODAY}T12:00:00Z`);
  const session = { ...server.createSession(), expires_at: 4_000_000_000 };
  await page.addInitScript((value) => {
    localStorage.setItem('pfennig-session', value);
  }, JSON.stringify(session));
  return server;
}

/** Gives Anna the connection to Splitwise, with invented expenses. */
export function addSplitwise(server: FakeSupabase, isConnected = true) {
  const own = {
    user_id: server.users[0]?.id ?? '',
    created_at: '2027-01-10T00:00:00Z',
  };
  server.rows('splitwise_connections').push({
    ...own,
    start_date: '2027-01-01',
    is_connected: isConnected,
    last_sync_at: isConnected ? '2027-01-10T12:00:00Z' : null,
  });
  const expense = {
    ...own,
    external_updated_at: '2027-01-10T00:00:00Z',
    status: 'pending',
    reason: null,
    transaction_id: null,
  };
  const add = () => {
    server.rows('splitwise_imports').push(
      {
        ...expense,
        id: 'pizza',
        external_id: 1,
        date: '2027-01-10',
        title: 'Pizza',
        amount_cents: 200,
      },
      {
        ...expense,
        id: 'cinema',
        external_id: 2,
        date: '2027-01-09',
        title: 'Cinema',
        amount_cents: 600,
      },
      {
        ...expense,
        id: 'taxi',
        external_id: 3,
        date: '2027-01-08',
        title: 'Taxi in New York',
        amount_cents: null,
        status: 'unsupported',
        reason: 'currency',
      },
    );
    const counts = {
      added: 2,
      updated: 0,
      deleted: 0,
      failed: 0,
      not_imported: 1,
    };
    server.rows('splitwise_syncs').push({
      ...own,
      ...counts,
      id: 'sync-1',
      finished_at: '2027-01-10T12:00:00Z',
      problem: null,
    });
    return { status: 200, body: counts };
  };
  if (isConnected) add();
  else server.onSync = add;
}

/** Checks for sideways scrolling and controls smaller than 44 x 44 px. */
export async function expectToFitSmallPhone(page: Page, name: string) {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const width = document.documentElement.scrollWidth;
    if (width > 320) found.push(`page is ${width} px wide`);
    for (const target of document.querySelectorAll(
      'a, button, select, input:not([type=radio], [type=checkbox]), label:has([type=radio], [type=checkbox])',
    )) {
      const box = target.getBoundingClientRect();
      if (box.width > 0 && (box.width < 43.9 || box.height < 43.9)) {
        found.push(
          `${target.textContent || target.ariaLabel || target.tagName}: ${box.width} x ${box.height}`,
        );
      }
    }
    return found;
  });
  expect(problems, name).toEqual([]);
}

/** Runs the automatic WCAG 2.2 AA checks in one theme. */
export async function expectToBeAccessible(
  page: Page,
  theme: 'light' | 'dark',
  name: string,
) {
  await page.evaluate((value) => {
    document.documentElement.dataset.theme = value;
  }, theme);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => [id, nodes[0]?.html]),
    `${name}, ${theme}`,
  ).toEqual([]);
}
