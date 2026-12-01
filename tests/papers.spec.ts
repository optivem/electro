import { expect, test, type Page } from '@playwright/test';

// /papers: worker papers matrix, AI dates from scans, warnings decided by a person.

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

const kpi = (page: Page, label: string) => page.locator('.kpi', { hasText: label }).locator('> span').first();

test('/papers: the matrix is a table on desktop and one card per worker on phones', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/papers?lang=sr&theme=light');
  await expect(page.getByTestId('matrix')).toBeVisible();
  await expect(page.getByTestId('matrix').locator('tbody tr')).toHaveCount(5);
  await expect(page.getByTestId('matrix')).toContainText('истекла 20.11.2026');

  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByTestId('matrix')).toBeHidden();
  await expect(page.getByTestId('matrix-cards').locator('li')).toHaveCount(5);
  await expect(page.getByTestId('card-milos')).toContainText('нема');
  await expect(page.getByTestId('card-milos')).toContainText('Недостаје или истекло');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/papers: choosing an action and correcting a scan date update the KPIs and the audit log', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/papers?lang=sr&theme=light&role=office#step-3');
  await expect(kpi(page, 'Чека одлуку')).toHaveText('11');

  const visa = page.getByTestId('warning-W-nenad-visa');
  await visa.getByRole('button', { name: /Покрени продужење/ }).click();
  await expect(visa.locator('.tag')).toHaveText('Продужење покренуто');
  await expect(kpi(page, 'Чека одлуку')).toHaveText('10');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(1);
  await expect(log.first()).toContainText('Продужење покренуто');
  await expect(log.first()).toContainText('Ненад Ђ.');
  await expectNoHorizontalScroll(page);

  // Correcting Dejan's medical (AI read 12/2026) to a later date clears the yellow cell.
  await page.goto('/papers?lang=sr&theme=light#step-2');
  await expect(kpi(page, 'Истиче')).toHaveText('3');
  const scan = page.getByTestId('scan-S-dejan-medical');
  await scan.getByRole('button', { name: 'Исправи' }).click();
  await page.getByTestId('date-S-dejan-medical').fill('2027-06-30');
  await scan.getByRole('button', { name: 'Сачувај' }).click();
  await expect(scan.locator('.tag')).toHaveText('Исправљено: 30.06.2027');
  await expect(kpi(page, 'Истиче')).toHaveText('2');
  await expect(kpi(page, 'Чека одлуку')).toHaveText('9');

  // The decisions survive a reload (saved through the mock API).
  await page.goto('/papers?lang=sr&theme=light#step-3');
  await page.reload();
  await expect(page.locator('.audit li')).toHaveCount(2);
  await expect(page.locator('.audit li').first()).toContainText('30.06.2027');
  expect(errors).toEqual([]);
});
