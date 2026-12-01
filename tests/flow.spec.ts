import { expect, test, type Page } from '@playwright/test';

// /flow: one invented day on P2 Kassel in three lanes (field, office, planning); each step shows what comes in,
// what the AI drafts, who confirms and a link to its module. Home links to it.

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
}

test('/flow: three lanes, ten steps with input, AI draft, who confirms and a module link', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?lang=en&theme=light&role=foreman');
  await page.getByTestId('home-flow-link').click();
  await expect(page).toHaveURL(/\/flow$/);
  await expect(page.locator('h1')).toHaveText('Workflow');
  await expect(page.getByTestId('flow-day')).toContainText('P2 Kassel');

  for (const [lane, steps] of [['field', 5], ['office', 3], ['planning', 2]] as const) {
    await expect(page.locator(`[data-lane="${lane}"] .fl-step`)).toHaveCount(steps);
  }
  const report = page.locator('[data-step="report"]');
  await expect(report).toContainText('Bautagebuch');
  await expect(report.locator('[data-role="foreman"]')).toHaveText('Foreman');
  await expect(page.locator('[data-step="changes"]')).toContainText('NT-12');
  await expect(page.locator('[data-step="changes"] [data-role="projectLead"]')).toHaveText('Project manager');
  await expectNoHorizontalScroll(page);

  await page.locator('[data-step="material"] .fl-open').click();
  await expect(page).toHaveURL(/\/material$/);

  await page.goto('/flow?lang=sr&theme=dark');
  await expect(page.locator('h1')).toHaveText('Ток рада');
  await page.setViewportSize({ width: 1280, height: 860 });
  await expectNoHorizontalScroll(page);

  expect(errors).toEqual([]);
});
