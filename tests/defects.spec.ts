import { expect, test, type Page } from '@playwright/test';

// /defects: German list with the AI's translation, per-foreman split, closing with a photo,
// and the AI's German closure message that the office edits, approves and marks sent. Every step is logged.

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

test('/defects: the list shows original, translation with confidence, and splits per foreman', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/defects?lang=sr&theme=light#step-1');
  await expect(page.getByTestId('kpi-open')).toHaveText('3');
  const list = page.getByTestId('list');
  await expect(list).toContainText('Türdichtung Feld 5 beschädigt.');
  await expect(list).toContainText('74%');
  await expect(list).toContainText('провери оригинал');
  await list.getByTestId('who-marko').click();
  await expect(list.locator('tbody tr')).toHaveCount(1);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/defects: a defect closes only with a photo; closing updates KPIs and the log', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/defects?lang=sr&theme=light#step-2');
  await expect(page.getByTestId('close-M-4.1')).toBeDisabled();
  await page.getByTestId('photo-M-4.1').click();
  await page.getByTestId('close-M-4.1').click();
  await expect(page.getByTestId('kpi-open')).toHaveText('2');
  await expect(page.getByTestId('kpi-closed')).toHaveText('3');
  // List 4 now has a closed point, so a second closure message waits to be sent.
  await expect(page.getByTestId('kpi-waiting')).toHaveText('2');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(2);
  await expect(log.first()).toContainText('Недостатак затворен');
  await expect(log.first()).toContainText('Марко П.');
  await expectNoHorizontalScroll(page);

  await page.reload();
  await expect(page.getByTestId('kpi-open')).toHaveText('2');
});

test('/defects: the office edits, approves and marks the closure message sent; the AI never sends', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/defects?lang=de&theme=dark#step-3');
  const drafts = page.getByTestId('drafts');
  await expect(drafts).toContainText('93%');
  await expect(page.getByTestId('draft-ML-7')).toContainText('Mängelliste Nr. 7');
  await page.getByTestId('edit-ML-7').click();
  await drafts.locator('textarea').fill('Mängelbeseitigung, Mängelliste Nr. 7 (vom Büro geändert)');
  await drafts.getByRole('button', { name: 'Speichern und freigeben' }).click();
  await expect(page.getByTestId('draft-ML-7')).toContainText('vom Büro geändert');
  await expect(page.getByTestId('kpi-waiting')).toHaveText('1');
  await page.getByTestId('mark-ML-7').click();
  await expect(page.getByTestId('sent-ML-7')).toBeVisible();
  await expect(page.getByTestId('kpi-waiting')).toHaveText('0');
  await expect(page.locator('.audit li').first()).toContainText('Als an die Bauleitung gesendet markiert');
  await expect(page.locator('.audit li')).toHaveCount(2);
  expect(errors).toEqual([]);
});
