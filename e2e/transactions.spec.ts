import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const VIEWS = ['Daily', 'Monthly', 'Yearly', 'Calendar'];

const showView = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime('2026-12-29T12:00:00Z');
});

test('opens without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url());
  });

  await page.goto('./');

  await expect(page.getByText('Coffee and cake')).toBeVisible();
  expect(errors).toEqual([]);
});

test('moves between months and years', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(
    page.getByRole('heading', { name: 'January 2027' }),
  ).toBeVisible();
  await expect(page.getByText('No entries this month')).toBeVisible();

  await showView(page, 'Yearly');
  await page.getByRole('button', { name: 'Previous year' }).click();
  await page.getByRole('button', { name: /^March/ }).click();
  await expect(page.getByRole('heading', { name: 'March 2026' })).toBeVisible();
});

test('shows a summary for the day, the month and the year', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.getByText('Total December')).toBeVisible();

  await showView(page, 'Daily');
  await expect(page.getByText('Total today')).toBeVisible();
  await expect(page.getByText('Coffee and cake')).toBeVisible();
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(page.getByRole('heading', { name: /28 Dec/ })).toBeVisible();
  await expect(page.getByText('Coffee and cake')).toBeHidden();

  await showView(page, 'Yearly');
  await expect(page.getByText('Total 2026')).toBeVisible();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(12);
});

test('stays light when the device uses dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
});

test('opens the entries of a calendar day', async ({ page }) => {
  await page.goto('./');
  await showView(page, 'Calendar');
  await page.getByRole('button', { name: /28 December/ }).click();
  await expect(
    page.getByRole('region', { name: /28 December/ }).getByText('+2.850,00'),
  ).toHaveCount(2);
});

test('fits a 320 px wide screen with large enough buttons', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');

  for (const view of VIEWS) {
    await showView(page, view);
    const contentWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(contentWidth, view).toBeLessThanOrEqual(320);

    for (const target of await page
      .locator('a:visible, button:visible')
      .all()) {
      const box = await target.boundingBox();
      const name = `${view}: ${await target.innerText()}`;
      expect(box?.width, name).toBeGreaterThanOrEqual(44);
      expect(box?.height, name).toBeGreaterThanOrEqual(44);
    }
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`meets WCAG AA in ${colorScheme} mode`, async ({ page }) => {
    await page.goto('./');
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme;
    }, colorScheme);

    for (const view of VIEWS) {
      await showView(page, view);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations, view).toEqual([]);
    }
  });
}
