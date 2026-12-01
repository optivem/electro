import { expect, test, type Page } from '@playwright/test';

// /changes: the calculation draft of each Nachtrag (hours × rate, material from the price list, surcharges, total).
// The AI marks guessed lines with reason and confidence; the technical administrator corrects lines, the project lead
// approves (which locks the calculation). Every correction and approval is logged; the KPIs follow the corrected total.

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

test('/changes: the AI calculation draft shows labour, material, surcharges and marks its guesses', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/changes?lang=en&theme=light&role=techAdmin#step-2');
  const calc = page.getByTestId('calc-NT-11');
  await expect(calc).toContainText('Elektromonteur');
  await expect(page.getByTestId('amount-NT-11-l1')).toHaveText('812.00 €');
  await expect(page.getByTestId('amount-NT-11-z1')).toHaveText('27.75 €');
  await expect(page.getByTestId('total-NT-11')).toHaveText('1,511.00 €');
  await expect(page.getByTestId('guess-NT-11-l2')).toContainText('AI guess');
  await expect(page.getByTestId('guess-NT-11-l2')).toContainText('68%');
  await expect(page.getByTestId('guesses-NT-11')).toContainText('2');
  await expect(page.getByTestId('guess-NT-12-z2')).toBeVisible();
  // The technical administrator may correct but not approve.
  await expect(page.locator('#b-NT-11').getByRole('button', { name: 'Confirm' })).toBeDisabled();
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/changes: the technical administrator corrects a line, the project lead approves; total, KPIs and log follow', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/changes?lang=en&theme=light&role=techAdmin#step-2');
  await expect(page.getByTestId('kpi-draft')).toHaveText('7,896.06 €');
  await page.getByTestId('fix-NT-11-m2').click();
  await page.getByTestId('qty-NT-11-m2').fill('95');
  await page.getByTestId('save-NT-11-m2').click();
  await expect(page.getByTestId('amount-NT-11-m2')).toHaveText('137.75 €');
  await expect(page.getByTestId('total-NT-11')).toHaveText('1,527.24 €');
  await expect(page.getByTestId('fixed-NT-11-m2')).toContainText('Corrected');
  await expect(page.getByTestId('guess-NT-11-m2')).toHaveCount(0);
  await expect(page.getByTestId('kpi-draft')).toHaveText('7,912.30 €');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(1);
  await expect(log.first()).toContainText('Calculation line corrected');
  await expect(log.first()).toContainText('Technical administrator');
  await expectNoHorizontalScroll(page);

  // Check a guessed line without changing it.
  await page.getByTestId('fix-NT-11-l2').click();
  await page.getByTestId('save-NT-11-l2').click();
  await expect(page.getByTestId('fixed-NT-11-l2')).toContainText('Checked');
  await expect(page.getByTestId('guesses-NT-11')).toHaveCount(0);
  await expect(log.first()).toContainText('Calculation line checked');

  await page.goto('/changes?lang=en&theme=light&role=projectLead#step-2');
  await expect(page.getByTestId('total-NT-11')).toHaveText('1,527.24 €');
  await page.locator('#b-NT-11').getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByTestId('locked-NT-11')).toBeVisible();
  await expect(page.getByTestId('fix-NT-11-l1')).toHaveCount(0);
  await expect(log).toHaveCount(3);
  await expect(log.first()).toContainText('Draft approved');
  await expect(log.first()).toContainText('Project manager');

  await page.goto('/changes?lang=en&theme=light&role=office#step-3');
  await page.getByTestId('mark-NT-11').click();
  await expect(page.getByTestId('kpi-draft')).toHaveText('6,385.06 €');
  await expect(page.getByTestId('kpi-sent')).toHaveText('3,069.08 €');
  await page.reload();
  await expect(page.getByTestId('kpi-sent')).toHaveText('3,069.08 €');
  expect(errors).toEqual([]);
});

test('/changes: the calculation stacks at 360 px in Serbian and German keeps the German positions', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/changes?lang=sr&theme=dark&role=techAdmin#step-2');
  await expect(page.getByTestId('calc-NT-12')).toContainText('Erschwerniszuschlag Überkopfarbeit');
  await expect(page.getByTestId('total-NT-12')).toHaveText('3.730,82 €');
  await expect(page.getByTestId('guess-NT-12-m2')).toContainText('AI процена');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/automation-map: cost calculation is in the demo', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/automation-map?lang=en&theme=light');
  const row = page.locator('[data-process="calc"]');
  await expect(row).toContainText('Cost calculation for additional works');
  await expect(row.getByRole('link')).toHaveAttribute('href', '/changes');
  expect(errors).toEqual([]);
});
