import { expect, test, type Page } from '@playwright/test';

// /material: shortages quoted from the daily reports, turned by the AI into order lines with reason and confidence.
// The foreman confirms, changes or rejects; the office marks confirmed lines ordered with a delivery date. Every step is logged.

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
}

test('/material: the foreman confirms, changes and rejects AI order lines; KPIs and the log follow', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/material?lang=sr&theme=light#step-1');
  await expect(page.getByTestId('kpi-confirm')).toHaveText('6');
  await expect(page.getByTestId('kpi-open')).toHaveText('4');
  await expect(page.getByTestId('kpi-due')).toHaveText('3');
  const lines = page.getByTestId('lines');
  // The quote stays Serbian, the AI line shows its confidence.
  await expect(page.getByTestId('quote-S-1')).toContainText('Фале нам уводнице М25');
  await expect(lines).toContainText('63%');

  await lines.locator('#b-S-2').getByRole('button', { name: 'Потврди' }).click();
  await expect(page.getByTestId('kpi-confirm')).toHaveText('5');
  await expect(page.getByTestId('kpi-office')).toHaveText('1');

  await page.getByTestId('editqty-S-1').click();
  await page.getByTestId('qty-S-1').fill('40');
  await lines.getByRole('button', { name: 'Сачувај и потврди' }).click();
  await expect(lines.locator('#b-S-1')).toContainText('40 ком');

  await lines.locator('#b-S-5').getByRole('button', { name: 'Одбиј', exact: true }).click();
  await lines.locator('#rr-S-5').selectOption('2');
  await lines.getByRole('button', { name: 'Одбиј са разлогом' }).click();
  await expect(page.getByTestId('kpi-confirm')).toHaveText('3');
  await expect(page.getByTestId('kpi-office')).toHaveText('2');

  const log = page.locator('.audit li');
  await expect(log).toHaveCount(3);
  await expect(log.first()).toContainText('Ставка поруџбине одбијена');
  await expect(log.first()).toContainText('Купљено на градилишту');
  await expect(log.nth(1)).toContainText('Количина промењена и потврђена');
  await expect(log.nth(1)).toContainText('Ненад Ђ.');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/material: the office marks a confirmed line ordered with a delivery date; it shows per site', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/material?lang=en&theme=dark#step-1');
  await page.getByTestId('lines').locator('#b-S-4').getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByTestId('kpi-office')).toHaveText('1');

  await page.goto('/material?lang=en&theme=dark#step-2');
  await expect(page.getByTestId('eta-S-4')).toHaveValue('2026-11-30');
  await page.getByTestId('eta-S-4').fill('2026-12-03');
  await page.getByTestId('order-S-4').click();
  await expect(page.getByTestId('ordered-S-4')).toBeVisible();
  await expect(page.getByTestId('kpi-office')).toHaveText('0');
  await expect(page.getByTestId('kpi-open')).toHaveText('5');
  await expect(page.getByTestId('kpi-due')).toHaveText('4');
  await expect(page.locator('.audit li').first()).toContainText('Marked as ordered');
  await expect(page.locator('.audit li').first()).toContainText('Office');

  await page.goto('/material?lang=en&theme=dark#step-3');
  await expect(page.getByTestId('site-P3')).toContainText('Cable lugs 16 mm²');
  await page.reload();
  await expect(page.getByTestId('kpi-open')).toHaveText('5');
  expect(errors).toEqual([]);
});

test('/material: per-site list at 360px in German, no horizontal scroll', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/material?lang=de&theme=dark#step-3');
  await expect(page.getByTestId('site-P4')).toContainText('FI-Schalter 40 A / 30 mA');
  await expect(page.getByTestId('site-P4')).toContainText('diese Woche');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
