import { expect, test, type Page } from '@playwright/test';
import {
  expectToBeAccessible,
  expectToFitSmallPhone,
  addSplitwise,
  startSignedIn,
} from './helpers';

const SCREENS = [
  '/search',
  '/entry/new',
  '/entry/2026-12-28-20',
  '/stats',
  '/stats?period=custom',
  '/stats/groceries',
  '/accounts',
  '/accounts/card',
  '/accounts/card/edit',
  '/more',
  '/more/account',
  '/more/categories',
  '/more/categories/gym',
  '/more/repeating',
  '/more/repeating/new',
  '/more/bookmarks',
  '/stats?period=year',
  '/stats?type=budget',
  '/stats/budget/groceries?type=budget',
  '/more/splitwise',
  '/more/splitwise/pizza',
  '/more/export',
  '/more/backup',
];

async function open(page: Page, path: string) {
  await page.goto(`./#${path}`);
  await page.getByRole('heading', { level: 1 }).waitFor({ state: 'attached' });
}

test.beforeEach(async ({ page }) => {
  addSplitwise(await startSignedIn(page));
});

test('adds, edits, deletes and restores an entry', async ({ page }) => {
  await open(page, '/');
  await page.getByRole('link', { name: 'Add entry' }).click();
  await page.getByLabel('Amount in euros').fill('1.234,5');
  await expect(page.getByText('Saved as 1.234,50')).toBeVisible();
  await page.getByRole('button', { name: 'Add entry' }).click();
  await expect(page.getByText('Choose a category')).toBeVisible();

  await page.getByText('Shopping', { exact: true }).click();
  await page.getByLabel('Title (optional)').fill('New laptop');
  await page.getByRole('button', { name: 'Add entry' }).click();
  const row = page.getByRole('link', { name: /New laptop/ });
  await expect(row).toContainText('−1.234,50');

  await row.click();
  await expect(page.getByLabel('Amount in euros')).toHaveValue('1234,50');
  await page.getByLabel('Amount in euros').fill('999');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(row).toContainText('−999,00');

  await row.click();
  await page.getByRole('button', { name: 'Delete entry' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row).toBeHidden();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(row).toContainText('−999,00');
});

test('a transfer changes balances but not income or expenses', async ({
  page,
}) => {
  await open(page, '/');
  const summary = page.locator('dl');
  const before = await summary.innerText();

  await page.getByRole('link', { name: 'Add entry' }).click();
  await page.getByRole('button', { name: 'Transfer' }).click();
  await page.getByLabel('Amount in euros').fill('10');
  await page.getByLabel('From account').selectOption('Bank');
  await page.getByLabel('To account').selectOption('Bank');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await expect(page.getByText('Choose a different account')).toBeVisible();
  await page.getByLabel('To account').selectOption('Cash');
  await page.getByLabel('Title (optional)').fill('Pocket money');
  await page.getByRole('button', { name: 'Add entry' }).click();

  await expect(page.getByRole('link', { name: /Pocket money/ })).toBeVisible();
  expect(await summary.innerText()).toBe(before);
  await page.getByRole('link', { name: 'Accounts' }).click();
  await page.getByRole('link', { name: /^Cash/ }).click();
  await expect(page.getByRole('link', { name: /Pocket money/ })).toContainText(
    '+10,00',
  );
});

test('searches and filters entries', async ({ page }) => {
  await open(page, '/');
  await page.getByRole('link', { name: 'Search and filter' }).click();
  await page.getByLabel('Title or note').fill('bicycle');
  await expect(
    page
      .getByRole('main')
      .getByText(/entr(y|ies)/)
      .first(),
  ).toContainText('2 entries');
  await page.getByLabel('Type').selectOption('Income');
  await expect(page.getByText('Nothing found')).toBeVisible();
  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(page.getByLabel('Title or note')).toHaveValue('');
});

test('opens a category from Stats and returns to the same period', async ({
  page,
}) => {
  await open(page, '/stats');
  await page.getByRole('button', { name: 'Year', exact: true }).click();
  await page.getByRole('link', { name: /^Groceries/ }).click();
  await expect(page.getByText('Six-month trend')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(
    page.getByRole('button', { name: 'Year', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('changes accounts and categories', async ({ page }) => {
  await open(page, '/accounts/new');
  await page.getByLabel('Name').fill('Travel card');
  await page.getByLabel('Type').selectOption('Card');
  await page.getByLabel('Starting balance in euros').fill('50');
  await page.getByRole('button', { name: 'Money I owe' }).click();
  await page.getByRole('button', { name: 'Add account' }).click();
  await expect(page.getByRole('link', { name: /Travel card/ })).toContainText(
    '50,00 € due',
  );
  await page.getByRole('button', { name: 'Change order' }).click();
  await page.getByRole('button', { name: 'Move Travel card up' }).click();
  await expect(
    page.getByRole('region', { name: 'Card' }).getByRole('listitem').first(),
  ).toContainText('Travel card');

  await page.getByRole('link', { name: 'More' }).click();
  await page.getByRole('link', { name: /Categories/ }).click();
  await page.getByRole('link', { name: 'WiFi' }).click();
  await page
    .getByLabel('Merge into another category')
    .selectOption('Mobile plan');
  await page.getByRole('button', { name: 'Merge into Mobile plan' }).click();
  await page.getByRole('button', { name: 'Merge', exact: true }).click();
  await expect(page.getByText('Categories merged')).toBeVisible();
  await expect(page.getByRole('link', { name: 'WiFi' })).toBeHidden();
});

test('switches to the dark theme', async ({ page }) => {
  await open(page, '/more');
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(14, 21, 20)',
  );
});

for (const path of SCREENS) {
  test(`${path} fits 320 px and is accessible`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, path);
    await expectToFitSmallPhone(page, path);
    await expectToBeAccessible(page, 'light', path);
    await expectToBeAccessible(page, 'dark', path);
  });
}
