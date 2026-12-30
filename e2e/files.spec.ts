import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { startSignedIn } from './helpers';

async function download(page: Page) {
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const file = await waiting;
  return { name: file.suggestedFilename(), path: await file.path() };
}

const rowNamed = (page: Page, name: RegExp) => page.getByRole('link', { name });

test('exports a CSV and an Excel file', async ({ page }) => {
  await startSignedIn(page);
  await page.goto('./#/more/export');
  await page.getByRole('button', { name: 'CSV' }).click();
  await page.getByLabel('From').fill('2026-12-29');
  await page.getByRole('button', { name: /^Create file with/ }).click();
  const csv = await download(page);
  expect(csv.name).toBe('pfennig-2026-12-29-to-2026-12-31.csv');
  const text = await readFile(csv.path, 'utf8');
  expect(text).toContain(
    '29.12.2026;Expense;Coffee and cake;Food out;Cash;;-5,23;;',
  );

  // Another choice takes the old file away.
  await page.getByRole('button', { name: 'Excel' }).click();
  await expect(page.getByRole('button', { name: 'Download' })).toBeHidden();
  await page.getByRole('button', { name: /^Create file with/ }).click();
  const excel = await download(page);
  expect(excel.name).toBe('pfennig-2026-12-29-to-2026-12-31.xlsx');
  expect((await readFile(excel.path)).subarray(0, 2).toString()).toBe('PK');
});

test('hands the file to the share menu, and closing it is no error', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const shared: string[] = [];
    Object.assign(window, { shared });
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: ({ files }: { files: File[] }) => {
        shared.push(files[0]?.name ?? '');
        return shared.length === 1
          ? Promise.reject(new DOMException('Closed', 'AbortError'))
          : Promise.resolve();
      },
    });
  });
  const server = await startSignedIn(page);
  await page.goto('./#/more/backup');
  await page.getByRole('button', { name: 'Create backup' }).click();
  const share = page.getByRole('button', { name: 'Share' });
  await share.click();
  await expect(page.getByRole('alert').filter({ hasText: /./ })).toHaveCount(0);
  await expect(page.getByText('No backup yet')).toBeVisible();
  await share.click();
  await expect(page.getByText('Last backup: 29 Dec 2026, 13:00')).toBeVisible();
  await expect
    .poll(() => server.rows('settings')[0]?.last_backup_at)
    .toBe('2026-12-29T12:00:00.000Z');
});

test('restores a backup after showing what is in it', async ({ page }) => {
  const server = await startSignedIn(page);
  await page.goto('./#/more/backup');
  await page.getByRole('button', { name: 'Create backup' }).click();
  const { name, path } = await download(page);
  expect(name).toBe('pfennig-backup-2026-12-29.json');
  const count = server.rows('transactions').length;

  // Something changes after the backup.
  await page.goto('./#/');
  await rowNamed(page, /Coffee and cake/).click();
  await page.getByRole('button', { name: 'Delete entry' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(rowNamed(page, /Bakery and fruit/)).toBeVisible();
  await expect(rowNamed(page, /Coffee and cake/)).toBeHidden();

  await page.goto('./#/more/backup');
  await page.getByLabel('Backup file').setInputFiles({
    name,
    mimeType: 'application/json',
    buffer: await readFile(path),
  });
  const preview = page.getByRole('region', { name: /^Backup from 29 Dec/ });
  await expect(preview.getByRole('row', { name: /^Entries/ })).toContainText(
    `${count}${count - 1}`,
  );
  await preview.getByRole('button', { name: 'Restore this backup' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(server.rows('transactions').some((row) => row.deleted_at)).toBe(true);

  await preview.getByRole('button', { name: 'Restore this backup' }).click();
  await page.getByRole('button', { name: 'Replace' }).click();
  await expect(page.getByText('Backup restored')).toBeVisible();
  await page.goto('./#/');
  await expect(rowNamed(page, /Coffee and cake/)).toBeVisible();
});

test('explains a wrong file and changes nothing', async ({ page }) => {
  const server = await startSignedIn(page);
  await page.goto('./#/more/backup');
  await page.getByLabel('Backup file').setInputFiles({
    name: 'holiday.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"photos": []}'),
  });
  await expect(
    page.getByText('This is not a Pfennig backup file.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /Restore/ })).toHaveCount(0);
  expect(server.rows('transactions').length).toBeGreaterThan(400);
});

test('reminds of a backup after 30 days', async ({ page }) => {
  const server = await startSignedIn(page);
  await page.goto('./');
  await expect(rowNamed(page, /Coffee and cake/)).toBeVisible();
  await expect(rowNamed(page, /Time for a backup/)).toBeHidden();
  Object.assign(server.rows('settings')[0] ?? {}, {
    last_backup_at: '2026-11-01T00:00:00Z',
  });
  await page.reload();
  await rowNamed(page, /Time for a backup/).click();
  await expect(page.getByText(/^Last backup: 1 Nov 2026/)).toBeVisible();
});
