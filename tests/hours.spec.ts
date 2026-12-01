import { expect, test, type Page } from '@playwright/test';

// /hours: rule flags, regie signatures and AI suggestions; every decision updates the KPIs and the audit log.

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

test('/hours: accepting a rule hit lowers the open days over 10 h and is logged', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/hours?lang=sr&theme=light#step-1');
  await expect(page.getByTestId('kpi-over')).toHaveText('2');
  await expect(page.locator('.hr-week')).toContainText('одмор < 11 h');
  const rule = page.getByTestId('rule-H-marko-wed');
  await rule.getByRole('button', { name: 'Прихвати уз напомену' }).click();
  await expect(rule.locator('.tag.approved')).toHaveText('Прихваћено уз напомену');
  await expect(page.getByTestId('kpi-over')).toHaveText('1');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(1);
  await expect(log.first()).toContainText('Марко П.');
  await expectNoHorizontalScroll(page);

  // The decision survives a reload (saved through the mock API).
  await page.reload();
  await expect(page.getByTestId('kpi-over')).toHaveText('1');
  await expect(page.locator('.audit li')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('/hours: a recorded signature moves money from waiting to ready to invoice', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/hours?lang=sr&theme=light#step-2');
  await expect(page.getByTestId('kpi-waiting')).toHaveText('1.276 €');
  await expect(page.getByTestId('kpi-ready')).toHaveText('348 €');
  await expect(page.getByTestId('regie').locator('.tag.bad')).toHaveText('чека 4 дана');
  await page.getByTestId('sig-R-33').click();
  await expect(page.getByTestId('kpi-waiting')).toHaveText('812 €');
  await expect(page.getByTestId('kpi-ready')).toHaveText('812 €');
  await expect(page.locator('.audit li').first()).toContainText('Потпис надзора уписан');
  await expectNoHorizontalScroll(page);
});

test('/hours: the AI draft is edited by the office, never sent by the AI', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/hours?lang=de&theme=dark#step-3');
  const s = page.getByTestId('suggestions');
  await expect(s).toContainText('Die KI sendet und unterschreibt nichts');
  await expect(s).toContainText('89%');
  await page.getByTestId('edit-R-31').click();
  await s.locator('textarea').fill('Regiebericht Nr. 31 (vom Büro geändert)');
  await s.getByRole('button', { name: 'Speichern und bestätigen' }).click();
  await expect(page.getByTestId('draft-R-31')).toContainText('vom Büro geändert');
  await expect(page.locator('.audit li').first()).toContainText('Geändert und bestätigt');
  await expect(page.getByTestId('kpi-waiting')).toHaveText('1.276 €');

  // Confirming the waiting-time note holds R-33 back from "waiting for a signature".
  await page.locator('#b-R-33').getByRole('button', { name: 'Bestätigen' }).click();
  await expect(page.getByTestId('kpi-waiting')).toHaveText('812 €');
  await expect(page.locator('.audit li')).toHaveCount(2);
});
