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

test('/hours: the foreman clocks a worker in, on break, back and out; the day total feeds the week and the rules', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/hours?lang=en&theme=light#step-1');
  const today = page.getByTestId('today');
  await expect(today).toBeVisible();
  await expect(page.getByTestId('no-tracking')).toContainText('No location is tracked');
  await expect(page.getByTestId('today-reason')).toContainText('Preselected from the plan');
  await expect(page.getByTestId('kpi-over')).toHaveText('2');
  const marko = page.getByTestId('clock-marko');
  await expect(marko).toContainText('Not clocked in yet');
  await page.getByTestId('tap-marko-in').click();
  await expect(marko).toContainText('06:30');
  await page.getByTestId('tap-marko-breakStart').click();
  await page.getByTestId('tap-marko-breakEnd').click();
  await expect(marko).toContainText('11:30');
  await expect(marko).toContainText('12:00');
  await page.getByTestId('tap-marko-out').click();
  await expect(page.getByTestId('day-marko')).toContainText('11 h 00 min');
  await expect(page.getByTestId('day-marko')).toContainText('over 10 h');
  // Friday of the weekly table now shows the clocked 11 h and the open >10 h days grew.
  await expect(page.locator('.hr-week')).toContainText('11');
  await expect(page.getByTestId('kpi-over')).toHaveText('3');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(4);
  await expect(log.first()).toContainText('Clocked out');
  await expect(log.first()).toContainText('Marko P.');
  await expectNoHorizontalScroll(page);

  // Undo takes the last tap back and logs it.
  await page.getByTestId('untap-marko').click();
  await expect(page.getByTestId('kpi-over')).toHaveText('2');
  await expect(log).toHaveCount(5);

  await page.reload();
  await expect(page.getByTestId('clock-marko')).toContainText('back from break');
  expect(errors).toEqual([]);
});

test('/hours: a day over 6 h with no break gets an AI suggestion that the foreman decides', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/hours?lang=en&theme=dark#step-1');
  await page.getByTestId('today-site-P2').click();
  await expect(page.getByTestId('today-reason')).toContainText('Not the site');
  await page.getByTestId('tap-ivan-in').click();
  await page.getByTestId('tap-ivan-out').click();
  const brk = page.getByTestId('brk-ivan');
  await expect(brk).toContainText('92%');
  await expect(brk).toContainText('Why:');
  await expect(page.getByTestId('day-ivan')).toContainText('9 h 00 min');
  await brk.getByRole('button', { name: 'Deduct the break' }).click();
  await expect(page.getByTestId('day-ivan')).toContainText('8 h 30 min');
  await expect(page.locator('.audit li').first()).toContainText('AI break suggestion accepted');
  await expectNoHorizontalScroll(page);
});
