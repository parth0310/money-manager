import { expect, test, type Page } from '@playwright/test';
import { startSignedIn } from './helpers';

const rowNamed = (page: Page, name: RegExp) => page.getByRole('link', { name });
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('duplicates an entry with the date of today', async ({ page }) => {
  await startSignedIn(page);
  await page.goto('./#/');
  await rowNamed(page, /Farmers market/)
    .first()
    .click();
  await page.getByRole('link', { name: 'Duplicate' }).click();
  await expect(page.getByLabel('Amount in euros')).toHaveValue('28,65');
  await expect(page.getByLabel('Date')).toHaveValue('2026-12-29');
  await page.getByLabel('Title (optional)').fill('Second market');
  await button(page, 'Add entry').click();
  await expect(
    page.getByRole('region', { name: 'Tuesday 29 December' }),
  ).toContainText('Second market');
  await expect(rowNamed(page, /Farmers market/).first()).toBeVisible();
});

test('a bookmark fills in a new entry and can be removed', async ({ page }) => {
  const server = await startSignedIn(page);
  await page.goto('./#/');
  await rowNamed(page, /Coffee and cake/).click();
  await button(page, 'Bookmark').click();
  await expect(button(page, 'Bookmarked')).toBeDisabled();

  await page.goto('./#/entry/new');
  await page.getByRole('button', { name: /^Coffee and cake/ }).click();
  await expect(page.getByLabel('Amount in euros')).toHaveValue('5,23');
  await expect(page.getByRole('radio', { name: 'Food out' })).toBeChecked();
  await button(page, 'Add entry').click();
  await expect(rowNamed(page, /Coffee and cake/)).toHaveCount(2);

  await page.goto('./#/more/bookmarks');
  await page.getByRole('button', { name: /^Remove bookmark/ }).click();
  await expect(page.getByText('No bookmarks yet')).toBeVisible();
  await button(page, 'Undo').click();
  await expect(
    page.getByRole('listitem').filter({ hasText: '5,23' }),
  ).toBeVisible();
  expect(server.rows('bookmarks')).toHaveLength(1);
});

test('a repeating entry appears once on each date', async ({ page }) => {
  const server = await startSignedIn(page);
  await page.goto('./#/more/repeating');
  await page.getByRole('link', { name: 'Add repeating entry' }).click();
  await page.getByLabel('Amount in euros').fill('12,50');
  await page.getByText('Gym', { exact: true }).click();
  await page.getByLabel('Account', { exact: true }).selectOption('Bank');
  await page.getByLabel('Title (optional)').fill('Swimming');
  await page.getByLabel('Repeats').selectOption('Every week');
  await button(page, 'Add repeating entry').click();
  await expect(rowNamed(page, /Swimming/)).toContainText('next on 5 Jan 2027');

  const count = () =>
    server.rows('transactions').filter(({ title }) => title === 'Swimming')
      .length;
  expect(count()).toBe(1);
  await page.reload();
  await page.goto('./#/');
  await expect(rowNamed(page, /Swimming/)).toHaveCount(1);

  // The app is opened again after two dates have passed.
  server.today = '2027-01-13';
  await page.clock.setFixedTime('2027-01-13T12:00:00Z');
  await page.reload();
  await expect(rowNamed(page, /Swimming/)).toHaveCount(2);
  expect(count()).toBe(3);

  await page.goto('./#/more/repeating');
  await rowNamed(page, /Swimming/).click();
  await button(page, 'Pause').click();
  await expect(rowNamed(page, /Swimming/)).toContainText('paused');
  server.today = '2027-02-03';
  await page.clock.setFixedTime('2027-02-03T12:00:00Z');
  await page.reload();
  await rowNamed(page, /Swimming/).click();
  await button(page, 'Continue').click();
  // Nothing is filled in for the time of the pause.
  await expect(rowNamed(page, /Swimming/)).toContainText('next on 9 Feb 2027');
  expect(count()).toBe(3);

  await rowNamed(page, /Swimming/).click();
  await button(page, 'Delete repeating entry').click();
  await button(page, 'Delete').click();
  await expect(page.getByText('No repeating entries yet')).toBeVisible();
  expect(count()).toBe(3);
});

test('a budget shows what is left and stays for later months', async ({
  page,
}) => {
  await startSignedIn(page);
  await page.goto('./#/stats?period=year');
  await button(page, 'Budget').click();
  await expect(page.getByText('No budget yet')).toBeVisible();
  await rowNamed(page, /^Rent/).click();
  await button(page, 'Save limit').click();
  await expect(page.getByText(/Enter an amount/)).toBeVisible();
  await page.getByLabel('Monthly limit in euros').fill('800');
  await button(page, 'Save limit').click();
  await expect(rowNamed(page, /^Rent/)).toContainText('20,00 € left');
  await expect(rowNamed(page, /^Rent/)).toContainText('780,00 € of 800,00 €');

  await rowNamed(page, /^Rent/).click();
  await page.getByLabel('Monthly limit in euros').fill('700');
  await button(page, 'Save limit').click();
  await expect(rowNamed(page, /^Rent/)).toContainText('80,00 € over');
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(rowNamed(page, /^Rent/)).toContainText('700,00 € left');
  await page.getByRole('button', { name: 'Previous month' }).click();
  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page.getByText('No budget yet')).toBeVisible();
});

test('the year lists every month and ends with the final balance', async ({
  page,
}) => {
  await startSignedIn(page);
  await page.goto('./#/?view=Yearly');
  const total = await page
    .getByText('Total 2026')
    .locator('xpath=following-sibling::dd')
    .innerText();
  await page.goto('./#/stats?period=year');
  const months = page.getByRole('region', { name: 'What each month added' });
  await expect(months.getByRole('listitem')).toHaveCount(13);
  await expect(months.getByRole('listitem').first()).toContainText('January');
  const last = months.getByRole('listitem').last();
  await expect(last).toContainText('Final balance 2026');
  await expect(last).toContainText(total);
  await months.getByRole('button', { name: /^March/ }).click();
  await expect(page.getByRole('heading', { level: 2 }).first()).toContainText(
    'March 2026',
  );
});
