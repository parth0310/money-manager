import { expect, test, type Page } from '@playwright/test';
import { SESSION_KEY } from '../src/lib/sessionKey';
import { startSignedIn } from './helpers';

const rowNamed = (page: Page, name: RegExp) => page.getByRole('link', { name });
const note = (page: Page) => page.getByText(/You are offline/);

/** Looks at the storage of the device itself. */
const hasCopy = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<boolean>((resolve, reject) => {
        const opening = indexedDB.open('pfennig-data');
        opening.onerror = () => {
          reject(new Error('No storage'));
        };
        opening.onsuccess = () => {
          const database = opening.result;
          const counting = database
            .transaction('copies')
            .objectStore('copies')
            .count();
          counting.onsuccess = () => {
            database.close();
            resolve(counting.result > 0);
          };
        };
      }),
  );

test('without internet, everything can be read but not changed', async ({
  page,
  context,
}) => {
  await startSignedIn(page);
  await page.goto('./');
  await rowNamed(page, /Coffee and cake/).click();
  const save = page.getByRole('button', { name: 'Save changes' });
  await expect(save).toBeEnabled();

  await context.setOffline(true);
  await expect(note(page)).toContainText('29 Dec 2026, 13:00');
  await expect(save).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Delete entry' }),
  ).toBeDisabled();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Transactions' })
    .click();
  await expect(rowNamed(page, /Coffee and cake/)).toBeVisible();
  await expect(rowNamed(page, /Add entry/)).toHaveCount(0);

  await context.setOffline(false);
  await expect(note(page)).toBeHidden();
  await expect(rowNamed(page, /Add entry/).first()).toBeVisible();
});

test('shows the saved data at once when the server does not answer', async ({
  page,
}) => {
  test.setTimeout(40_000);
  const server = await startSignedIn(page);
  await page.goto('./');
  await expect(rowNamed(page, /Coffee and cake/)).toBeVisible();
  await expect.poll(() => hasCopy(page)).toBe(true);
  server.isDown = true;
  await page.reload();
  await expect(rowNamed(page, /Coffee and cake/)).toBeVisible();
  const problem = page.getByText(/The server is not responding/);
  await expect(problem).toBeVisible({ timeout: 12_000 });
  await expect(rowNamed(page, /Add entry/)).toHaveCount(0);

  // It notices by itself that the server is back.
  server.isDown = false;
  await expect(problem).toBeHidden({ timeout: 14_000 });
  await expect(rowNamed(page, /Add entry/).first()).toBeVisible();
});

test('signing out removes the copy, also without internet', async ({
  page,
  context,
}) => {
  await startSignedIn(page);
  await page.goto('./#/more');
  const signOut = page.getByRole('button', { name: 'Sign out' });
  await expect(signOut).toBeVisible();
  await expect.poll(() => hasCopy(page)).toBe(true);
  await context.setOffline(true);
  await signOut.click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(await hasCopy(page)).toBe(false);
  expect(
    await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY),
  ).toBeNull();
});

test.describe('installed', () => {
  test.use({ serviceWorkers: 'allow' });

  test('opens without internet, even with an expired session', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'Playwright cannot do this in WebKit');
    await startSignedIn(page);
    await page.goto('./');
    await expect(rowNamed(page, /Coffee and cake/)).toBeVisible();
    await expect.poll(() => hasCopy(page)).toBe(true);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.addInitScript((key) => {
      const session = JSON.parse(localStorage.getItem(key) ?? '{}') as object;
      localStorage.setItem(key, JSON.stringify({ ...session, expires_at: 1 }));
    }, SESSION_KEY);

    await context.setOffline(true);
    await page.reload();
    await expect(rowNamed(page, /Coffee and cake/)).toBeVisible();
    await expect(note(page)).toBeVisible();
    // Screens that were never opened before work too.
    await page.goto('./#/stats');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stats');
    await page.goto('./#/more/export');
    await page.getByRole('button', { name: /^Create file with/ }).click();
    await expect(page.getByRole('button', { name: 'Download' })).toBeVisible();
  });
});

test('describes itself so that phones can install it', async ({ request }) => {
  const answer = await request.get('./manifest.webmanifest');
  const manifest = (await answer.json()) as {
    display: string;
    start_url: string;
    icons: { src: string }[];
  };
  // The background script that shows notifications.
  expect(await (await request.get('./sw.js')).text()).toContain('push.js');
  expect((await request.get('./push.js')).ok()).toBe(true);
  expect(manifest).toMatchObject({
    name: 'Pfennig',
    display: 'standalone',
    start_url: '/money-manager/',
  });
  for (const src of [
    'apple-touch-icon.png',
    ...manifest.icons.map((i) => i.src),
  ]) {
    const icon = await request.get(`./${src}`);
    expect(icon.headers()['content-type'], src).toBe('image/png');
  }
});
