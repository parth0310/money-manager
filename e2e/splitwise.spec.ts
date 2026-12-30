import { expect, test, type Page } from '@playwright/test';
import { addSplitwise, startSignedIn } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const section = (page: Page, name: string) =>
  page.getByRole('region', { name, exact: true });

test('everybody else sees nothing of Splitwise', async ({ page }) => {
  await startSignedIn(page);
  await page.goto('./#/more');
  await expect(page.getByRole('link', { name: /Bookmarks/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Splitwise/ })).toHaveCount(0);
  await page.goto('./#/more/splitwise');
  await expect(page.getByText('not available for this account')).toBeVisible();
});

test('connects, approves my share and ignores an expense', async ({ page }) => {
  const server = await startSignedIn(page);
  addSplitwise(server, false);
  await page.goto('./#/more');
  await page.getByRole('link', { name: /Splitwise/ }).click();
  await expect(page.getByText('from 1 Jan 2027 on')).toBeVisible();
  await button(page, 'Connect Splitwise').click();
  await expect(page.getByText('2 new').filter({ visible: true })).toBeVisible();
  await expect(section(page, 'Not imported')).toContainText('Not in euros');

  await page.getByRole('link', { name: /Pizza/ }).click();
  await expect(page.getByText('2,00 €')).toBeVisible();
  await expect(page.getByLabel('Amount in euros')).toHaveCount(0);
  await button(page, 'Approve').click();
  await expect(page.getByText('Choose a category')).toBeVisible();
  await page.getByText('Food out', { exact: true }).click();
  await page.getByLabel('Note (optional)').fill('With friends');
  await button(page, 'Approve').click();
  await expect(section(page, 'To review').getByRole('listitem')).toHaveCount(1);

  await page.getByRole('link', { name: /Cinema/ }).click();
  await button(page, 'Ignore').click();
  await expect(page.getByText('Nothing to review')).toBeVisible();
  await page.getByText('Ignored (1)').click();
  await button(page, 'Bring back: Cinema').click();
  await expect(section(page, 'To review')).toContainText('Cinema');

  // The entry exists once, and Splitwise decides its amount.
  await page.goto('./#/?date=2027-01-10');
  await page.getByRole('link', { name: /Pizza/ }).click();
  await expect(page.getByText('Your share, from Splitwise')).toBeVisible();
  await expect(page.getByLabel('Note (optional)')).toHaveValue('With friends');
  await button(page, 'Delete entry').click();
  await button(page, 'Delete').click();
  await expect(page.getByText('Entry deleted')).toBeVisible();
  await page.goto('./#/more/splitwise');
  await expect(page.getByText('Ignored (1)')).toBeVisible();
});

test('a failed sync explains itself, and can be repeated', async ({ page }) => {
  const server = await startSignedIn(page);
  addSplitwise(server);
  server.onSync = () => ({ status: 502, body: { code: 'key_refused' } });
  await page.goto('./#/more/splitwise');
  await button(page, 'Sync now').click();
  await expect(page.getByText('did not accept the key')).toBeVisible();
  await expect(section(page, 'To review').getByRole('listitem')).toHaveCount(2);
  await expect(button(page, 'Sync now')).toBeEnabled();
});

test('disconnecting can delete everything that was imported', async ({
  page,
}) => {
  const server = await startSignedIn(page);
  addSplitwise(server);
  await page.goto('./#/more/splitwise');
  await page.getByLabel('Also delete everything').check();
  await button(page, 'Disconnect Splitwise').click();
  await button(page, 'Disconnect').click();
  await expect(button(page, 'Connect Splitwise')).toBeVisible();
  expect(server.rows('splitwise_imports')).toEqual([]);
});
