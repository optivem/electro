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
  await expect(page.getByTestId('matrix').locator('tbody tr')).toHaveCount(7);
  await expect(page.getByTestId('matrix')).toContainText('истекла 20.11.2026');

  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByTestId('matrix')).toBeHidden();
  await expect(page.getByTestId('matrix-cards').locator('li')).toHaveCount(7);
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
  await expect(kpi(page, 'Истиче')).toHaveText('5');
  const scan = page.getByTestId('scan-S-dejan-medical');
  await scan.getByRole('button', { name: 'Исправи' }).click();
  await page.getByTestId('date-S-dejan-medical').fill('2027-06-30');
  await scan.getByRole('button', { name: 'Сачувај' }).click();
  await expect(scan.locator('.tag')).toHaveText('Исправљено: 30.06.2027');
  await expect(kpi(page, 'Истиче')).toHaveText('4');
  await expect(kpi(page, 'Чека одлуку')).toHaveText('9');

  // The decisions survive a reload (saved through the mock API).
  await page.goto('/papers?lang=sr&theme=light#step-3');
  await page.reload();
  await expect(page.locator('.audit li')).toHaveCount(2);
  await expect(page.locator('.audit li').first()).toContainText('30.06.2027');
  expect(errors).toEqual([]);
});

test('/papers: apply-by date = travel - 4 weeks - 1 week buffer for a missing visa or registration; passed rows are red', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/papers?lang=en&theme=light');
  await expect(kpi(page, 'Apply-by date passed')).toHaveText('1');
  await expect(page.getByTestId('apply-by')).toContainText('invented demo value');
  const luka = page.getByTestId('apply-luka');
  await expect(luka).toHaveAttribute('data-late', 'true');
  await expect(luka).toContainText('Apply by 31.10.2026');
  await expect(luka).toContainText('passed 27 days ago');
  const aleksa = page.getByTestId('apply-aleksa');
  await expect(aleksa).toHaveAttribute('data-late', 'false');
  await expect(aleksa).toContainText('Apply by 05.12.2026');
  await expect(aleksa).toContainText('8 days left');
  // #37: rows lead with initials; the apply-by chip sits in the status cell.
  await expect(luka.locator('.st-ava')).toHaveCount(1);
  await expect(luka.locator('.st-status .tag.bad')).toContainText('Apply by 31.10.2026');
  await expect(page.getByTestId('card-luka')).toContainText('apply by 31.10.2026: passed');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
