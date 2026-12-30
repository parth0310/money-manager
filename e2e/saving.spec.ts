import { expect, test, type Page } from '@playwright/test';
import { FAKE_URL } from '../src/test/fakeSupabase';
import { startSignedIn } from './helpers';

const rowNamed = (page: Page, name: RegExp) => page.getByRole('link', { name });

async function fillEntry(page: Page, title: string) {
  await page.goto('./#/entry/new');
  await page.getByLabel('Amount in euros').fill('12,50');
  await page.getByText('Food out', { exact: true }).click();
  await page.getByLabel('Title (optional)').fill(title);
}

test('an entry is still there after a reload and on another device', async ({
  page,
  context,
}) => {
  const server = await startSignedIn(page);
  const otherDevice = await context.newPage();
  await startSignedIn(otherDevice, server);
  await otherDevice.goto('./');
  await expect(rowNamed(otherDevice, /Coffee and cake/)).toBeVisible();

  await fillEntry(page, 'Soup of the day');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await expect(rowNamed(page, /Soup of the day/)).toBeVisible();
  await page.reload();
  await expect(rowNamed(page, /Soup of the day/)).toContainText('−12,50');

  // Returning to the app is what refreshes it.
  await otherDevice.clock.setFixedTime('2026-12-29T12:10:00Z');
  await otherDevice.evaluate(() => {
    window.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(rowNamed(otherDevice, /Soup of the day/)).toBeVisible();
});

test('retrying after a lost answer never creates a duplicate', async ({
  page,
}) => {
  const server = await startSignedIn(page);
  await fillEntry(page, 'Only once');
  // The server saves the entry, but its answer never arrives.
  await page.route(
    `${FAKE_URL}/rest/v1/transactions*`,
    async (route) => {
      const request = route.request();
      server.handle({
        method: 'POST',
        url: request.url(),
        authorization: request.headers().authorization ?? '',
        body: request.postData() ?? '',
      });
      await route.abort();
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Add entry' }).click();
  await expect(page.getByRole('alert')).toContainText('not responding');
  await expect(page.getByLabel('Title (optional)')).toHaveValue('Only once');

  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(rowNamed(page, /Only once/)).toHaveCount(1);
  expect(
    server.rows('transactions').filter(({ title }) => title === 'Only once'),
  ).toHaveLength(1);
});

test('a month can start on payday, and the choice is saved', async ({
  page,
}) => {
  await startSignedIn(page);
  await page.goto('./#/more');
  await page.getByLabel('First day of the month').selectOption('25');
  await expect(
    page.getByText('January is 25 Jan 2026 – 24 Feb 2026'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Dark' }).click();
  await page.goto('./#/');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const heading = page.getByRole('heading', { level: 2 });
  await expect(heading).toContainText('December 2026');
  await expect(heading).toContainText('25 Dec 2026 – 24 Jan 2027');
  await expect(rowNamed(page, /Museum tickets/)).toBeHidden();

  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(heading).toContainText('25 Nov 2026 – 24 Dec 2026');
  await expect(rowNamed(page, /Museum tickets/)).toBeVisible();
  await page.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(30);
});

test('explains why an account with deleted entries must wait', async ({
  page,
}) => {
  await startSignedIn(page);
  await page.goto('./#/accounts/new');
  await page.getByLabel('Name').fill('Piggy bank');
  await page.getByRole('button', { name: 'Add account' }).click();
  await rowNamed(page, /Piggy bank/).click();
  await page.getByRole('link', { name: 'Add entry' }).click();
  await page.getByLabel('Account', { exact: true }).selectOption('Piggy bank');
  await page.getByLabel('Amount in euros').fill('5');
  await page.getByText('Food out', { exact: true }).click();
  await page.getByLabel('Title (optional)').fill('Mistake');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await rowNamed(page, /Mistake/).click();
  await page.getByRole('button', { name: 'Delete entry' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();

  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('30 days');
  await page.getByRole('button', { name: 'Archive account' }).click();
  await expect(page.getByRole('region', { name: 'Archived' })).toContainText(
    'Piggy bank',
  );
});

test('a new user starts empty and sees nothing from the user before', async ({
  page,
}) => {
  await startSignedIn(page);
  await page.goto('./');
  await expect(rowNamed(page, /Coffee and cake/)).toBeVisible();
  await page.goto('./#/more');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Email').fill('ben@example.com');
  const password = page.getByRole('textbox', { name: 'Password' });
  await password.fill('temporary-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Your name').fill('Ben');
  await page
    .getByRole('textbox', { name: 'New password', exact: true })
    .fill('bens-own-password');
  await page
    .getByRole('textbox', { name: 'Repeat new password' })
    .fill('bens-own-password');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('No entries this month')).toBeVisible();
  await expect(rowNamed(page, /Coffee and cake/)).toHaveCount(0);
});
