import { expect, test, type Page } from '@playwright/test';

// Home per role: "My day" for field roles, the overview for the project lead, the short page head on phones.

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

test('home @360px: one-line lead with More, KPI tiles above the fold', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/?lang=sr&theme=light&role=foreman');
  await expect(page.locator('.lead-toggle')).toBeVisible();
  const kpis = await page.locator('.home-kpis').boundingBox();
  expect(kpis!.y + kpis!.height).toBeLessThanOrEqual(780);
  expect(errors, 'console errors').toEqual([]);
});

test('home: field roles see "My day" with links to their screens', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/?lang=en&theme=light&role=fitter');
  await expect(page.locator('[data-my-day]')).toBeVisible();
  await expect(page.locator('[data-lead-overview]')).toHaveCount(0);
  await expect(page.locator('[data-role-row="defects"] b')).toHaveText('1');
  await page.locator('[data-role-row="defects"] a').click();
  await expect(page).toHaveURL(/\/defects/);
  expect(errors, 'console errors').toEqual([]);
});

test('home: the project lead sees the overview; the office keeps the general home', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?lang=en&theme=light&role=projectLead');
  await expect(page.locator('[data-lead-overview]')).toBeVisible();
  await expect(page.locator('[data-glance]')).toHaveCount(4);
  await expect(page.locator('[data-role-row="nachtraege"] b')).toHaveText('3');
  await expect(page.locator('[data-role-row="late"] b')).toHaveText('1');
  await page.locator('[data-role-row="nachtraege"] a').click();
  await expect(page).toHaveURL(/\/changes/);
  await page.goto('/?lang=en&theme=light&role=office');
  await expect(page.locator('[data-my-day], [data-lead-overview]')).toHaveCount(0);
  expect(errors, 'console errors').toEqual([]);
});
