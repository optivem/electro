import { expect, test, type Page } from '@playwright/test';

// The tests screen: findings resolved by a person update the KPIs, the audit log and the status of the German test report.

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

test('tests: resolving every finding releases the report for signature', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  // A fresh browser context has empty localStorage, so the mock API starts from its seed.
  await page.goto('/tests?lang=sr&theme=light#step-2');

  await expect(page.getByTestId('limits-banner')).toBeVisible();
  await expect(page.getByTestId('kpi-open')).toHaveText('3');
  await expect(page.getByTestId('ai-C7-rcdMs')).toContainText('91%');

  // Re-measure circuit 5: a value still under the limit is refused with a validation message, a good one resolves it.
  await page.getByTestId('how-C5-remeasure').click();
  const form5 = page.getByTestId('form-C5');
  await form5.getByTestId('value-insulationMOhm').fill('0,5');
  await form5.getByTestId('save').click();
  await expect(form5.locator('[data-validation="insulationMOhm_new"]')).toBeVisible();
  await form5.getByTestId('value-insulationMOhm').fill('2,1');
  await form5.getByTestId('save').click();
  await expect(page.getByTestId('resolved-C5')).toBeVisible();
  await expect(page.getByTestId('kpi-open')).toHaveText('2');

  // Accept circuit 6: the reason is required.
  await page.getByTestId('how-C6-accept').click();
  const form6 = page.getByTestId('form-C6');
  await form6.getByTestId('save').click();
  await expect(form6.locator('[data-validation="reason_missing"]')).toBeVisible();
  await form6.getByTestId('note').fill('Дуг вод до спољне табле, проверено са пројектантом.');
  await form6.getByTestId('save').click();
  await expect(page.getByTestId('resolved-C6')).toBeVisible();

  // Correct the entry of circuit 7 (0 ms).
  await page.getByTestId('how-C7-correct').click();
  const form7 = page.getByTestId('form-C7');
  await form7.getByTestId('value-rcdMs').fill('23');
  await form7.getByTestId('save').click();
  await expect(page.getByTestId('kpi-open')).toHaveText('0');
  await expect(page.locator('.audit li')).toHaveCount(3);
  await expectNoHorizontalScroll(page);

  await page.goto('/tests?lang=sr&theme=light#step-3');
  await expect(page.getByTestId('report-status')).toHaveAttribute('data-released', 'true');
  await expect(page.getByTestId('report-doc')).toContainText('bereit zur Unterschrift durch eine Elektrofachkraft');

  // Undo one decision: the report is not released again.
  await page.goto('/tests?lang=sr&theme=light#step-2');
  await page.getByTestId('undo-C7').click();
  await expect(page.getByTestId('kpi-open')).toHaveText('1');
  await expect(page.locator('.audit li')).toHaveCount(4);
  await page.goto('/tests?lang=sr&theme=light#step-3');
  await expect(page.getByTestId('report-status')).toHaveAttribute('data-released', 'false');
  await expect(page.getByTestId('report-doc')).toContainText('nicht freigegeben');

  expect(errors, 'console errors').toEqual([]);
});

test('/tests: shows the building type and the simplified hospital note', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/tests?lang=de&theme=light');
  const note = page.getByTestId('building-note');
  await expect(note).toHaveAttribute('data-building', 'office');
  await expect(note).toHaveAttribute('data-applies', 'false');
  await expect(note).toContainText('Krankenhaus');
  await expect(note).toContainText('keine Fachberatung');
  await expectNoHorizontalScroll(page);
  expect(errors, 'console errors').toEqual([]);
});
