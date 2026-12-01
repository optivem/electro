import { expect, test, type Page } from '@playwright/test';

// /changes: change orders (Nachträge) with € sums per status, the AI's German justification and cost estimate
// that the project lead edits and approves, and the office's sent / accepted / rejected steps. Every step is logged.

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

test('/changes: the list shows every change order and the € sum per status', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/changes?lang=en&theme=light#step-1');
  await expect(page.getByTestId('kpi-draft')).toHaveText('7,896.06 €');
  await expect(page.getByTestId('kpi-sent')).toHaveText('1,541.84 €');
  await expect(page.getByTestId('kpi-accepted')).toHaveText('704.58 €');
  await expect(page.getByTestId('kpi-rejected')).toHaveText('655.26 €');
  await expect(page.getByTestId('list').locator('tbody tr')).toHaveCount(6);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/changes: the lead approves, the office sends and records the answer; KPIs and the log follow', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/changes?lang=sr&theme=light&role=projectLead#step-2');
  const drafts = page.getByTestId('drafts');
  await expect(page.getByTestId('just-NT-11')).toContainText('Nachtrag NT-11');
  await expect(page.getByTestId('total-NT-11')).toContainText('1.511,00');
  await expect(drafts).toContainText('Ниска поузданост');
  await drafts.locator('#b-NT-11').getByRole('button', { name: 'Потврди' }).click();
  await expect(page.locator('.audit li')).toHaveCount(1);
  await expect(page.locator('.audit li').first()).toContainText('Шеф пројекта');
  await expectNoHorizontalScroll(page);

  await page.goto('/changes?lang=en&theme=light&role=office#step-3');
  await page.getByTestId('mark-NT-11').click();
  await expect(page.getByTestId('kpi-draft')).toHaveText('6,385.06 €');
  await expect(page.getByTestId('kpi-sent')).toHaveText('3,052.84 €');
  await page.getByTestId('accept-NT-11').click();
  await expect(page.getByTestId('kpi-accepted')).toHaveText('2,215.58 €');
  await page.getByTestId('refuse-NT-09').click();
  await expect(page.getByTestId('kpi-rejected')).toHaveText('2,197.10 €');
  await expect(page.getByTestId('kpi-sent')).toHaveText('0.00 €');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(4);
  await expect(log.first()).toContainText('Customer rejected');
  await expect(log.first()).toContainText('Office administrator');
  await expectNoHorizontalScroll(page);

  await page.reload();
  await expect(page.getByTestId('kpi-accepted')).toHaveText('2,215.58 €');
  expect(errors).toEqual([]);
});

test('/changes: the lead edits the German justification; it stays German in every language', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/changes?lang=de&theme=dark&role=projectLead#step-2');
  await page.getByTestId('edit-NT-12').click();
  await page.getByTestId('drafts').locator('textarea').fill('Nachtrag NT-12 (von der Projektleitung geändert)');
  await page.getByRole('button', { name: 'Speichern und freigeben' }).click();
  await expect(page.getByTestId('just-NT-12')).toContainText('von der Projektleitung geändert');
  await expect(page.locator('.audit li').first()).toContainText('Geändert und freigegeben');
  await page.goto('/changes?lang=en&theme=dark#step-2');
  await expect(page.getByTestId('just-NT-12')).toContainText('von der Projektleitung geändert');
  expect(errors).toEqual([]);
});
