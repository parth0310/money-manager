import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Checks for sideways scrolling and controls smaller than 44 x 44 px. */
export async function expectToFitSmallPhone(page: Page, name: string) {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const width = document.documentElement.scrollWidth;
    if (width > 320) found.push(`page is ${width} px wide`);
    for (const target of document.querySelectorAll(
      'a, button, select, input:not([type=radio]), label:has([type=radio])',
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
