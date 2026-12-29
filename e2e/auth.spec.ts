import { expect, test, type Page } from '@playwright/test';
import { FAKE_URL, PASSWORD } from '../src/test/fakeSupabase';
import {
  expectToBeAccessible,
  expectToFitSmallPhone,
  startSignedIn,
  answerWithFakeSupabase,
} from './helpers';

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email').fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name });

test('signs in, stays signed in, and signs out completely', async ({
  page,
}) => {
  await answerWithFakeSupabase(page);
  await page.goto('./#/more/account');
  await expect(page.getByText('Forgot')).toHaveCount(0);
  await signIn(page, 'anna@example.com');
  // Returns to the screen that was asked for.
  await expect(heading(page, 'My account')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Name')).toHaveValue('Anna');

  await page.getByRole('button', { name: 'Sign out on this device' }).click();
  await expect(heading(page, 'Sign in')).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await page.reload();
  await expect(heading(page, 'Sign in')).toBeVisible();
});

test('gives the same answer for a wrong email and a wrong password', async ({
  page,
}) => {
  await answerWithFakeSupabase(page);
  await page.goto('./');
  for (const email of ['anna@example.com', 'nobody@example.com']) {
    await signIn(page, email, 'wrong-password');
    await expect(page.getByRole('alert')).toHaveText(
      'The email or password is wrong.',
    );
  }
});

test('the first sign-in needs a new password, then switches users', async ({
  page,
}) => {
  await answerWithFakeSupabase(page);
  await page.goto('./');
  await signIn(page, 'ben@example.com', 'temporary-password');
  await expect(heading(page, 'Welcome')).toBeVisible();

  const password = page.getByRole('textbox', {
    name: 'New password',
    exact: true,
  });
  const repeated = page.getByRole('textbox', { name: 'Repeat new password' });
  await page.getByLabel('Your name').fill('Ben');
  await password.fill('short');
  await repeated.fill('different');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Use at least 10 characters')).toBeVisible();

  await password.fill('temporary-password');
  await repeated.fill('temporary-password');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toContainText('different');

  await password.fill('bens-own-password');
  await repeated.fill('bens-own-password');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(heading(page, 'Transactions')).toBeVisible();

  await page.getByRole('link', { name: 'More' }).click();
  await expect(page.getByRole('link', { name: /My account/ })).toContainText(
    'Ben',
  );
  await page.getByRole('button', { name: 'Sign out' }).click();
  await signIn(page, 'anna@example.com');
  await page.getByRole('link', { name: 'More' }).click();
  await expect(page.getByRole('link', { name: /My account/ })).toContainText(
    'Anna',
  );
});

test('changes the name and the password', async ({ page }) => {
  const server = await startSignedIn(page);
  await page.goto('./#/more/account');
  await page.getByLabel('Name').fill('Annika');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByText('Name saved')).toBeVisible();
  await expect(page.getByText('Preview with invented data')).toBeHidden();

  const current = page.getByRole('textbox', { name: 'Current password' });
  await current.fill('wrong-password');
  await page
    .getByRole('textbox', { name: 'New password', exact: true })
    .fill('annas-new-password');
  await page
    .getByRole('textbox', { name: 'Repeat new password' })
    .fill('annas-new-password');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('The current password is wrong.')).toBeVisible();
  await current.fill(PASSWORD);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText(/Password changed/)).toBeVisible();
  expect(server.users[0]).toMatchObject({
    name: 'Annika',
    password: 'annas-new-password',
  });
});

test('deletes the account only after the password and a confirmation', async ({
  page,
}) => {
  const server = await startSignedIn(page);
  await page.goto('./#/more/account');
  await page
    .getByRole('textbox', { name: 'Password to delete account' })
    .fill(PASSWORD);
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(server.users).toHaveLength(2);
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByRole('button', { name: 'Delete all' }).click();
  await expect(page.getByText(/were deleted/)).toBeVisible();
  expect(server.users.map((user) => user.email)).toEqual(['ben@example.com']);
});

test('asks to sign in again when the session has ended', async ({ page }) => {
  const server = await startSignedIn(page);
  server.endAllSessions();
  await page.goto('./#/stats');
  await expect(page.getByText('Please sign in again.')).toBeVisible();
  await signIn(page, 'anna@example.com');
  await expect(heading(page, 'Stats')).toBeVisible();
});

test('explains a connection problem and can try again', async ({ page }) => {
  const server = await startSignedIn(page);
  server.isDown = true;
  await page.goto('./');
  await expect(page.getByRole('alert')).toContainText(
    'The server is not responding',
    { timeout: 12_000 },
  );
  server.isDown = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(heading(page, 'Transactions')).toBeVisible();
});

test('signs out on this device without a connection', async ({ page }) => {
  await startSignedIn(page);
  await page.goto('./#/more/account');
  await heading(page, 'My account').waitFor();
  await page.unroute(`${FAKE_URL}/**`);
  await page.route(`${FAKE_URL}/**`, (route) => route.abort());
  await page.getByRole('button', { name: 'Sign out on all devices' }).click();
  await expect(page.getByRole('alert').first()).toBeAttached();
  await page.getByRole('button', { name: 'Sign out on this device' }).click();
  await expect(heading(page, 'Sign in')).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

for (const [email, password, title] of [
  ['', '', 'Sign in'],
  ['ben@example.com', 'temporary-password', 'Welcome'],
] as const) {
  test(`${title} fits 320 px and is accessible`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await answerWithFakeSupabase(page);
    await page.goto('./');
    if (email) await signIn(page, email, password);
    await heading(page, title).waitFor();
    await expectToFitSmallPhone(page, title);
    await expectToBeAccessible(page, 'light', title);
    await expectToBeAccessible(page, 'dark', title);
  });
}
