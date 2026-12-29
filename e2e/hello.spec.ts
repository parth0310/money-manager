import { expect, test } from '@playwright/test';

test('opens the Hello page without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url());
  });

  await page.goto('./');

  await expect(page.getByRole('heading', { name: 'Hello' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('fits a 320 px wide screen without sideways scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Hello' })).toBeVisible();

  const contentWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(contentWidth).toBeLessThanOrEqual(320);
});
