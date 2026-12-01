import { expect, test, type Page } from '@playwright/test';

// /progress: the AI estimates done % per section from the daily report; a person accepts, corrects or rejects;
// the KPIs, the progress table and the decision log follow.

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

test('/progress: accept, correct and reject estimates; KPIs, table and log follow', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/progress?lang=en&theme=light&role=foreman');
  await expect(page.locator('h1')).toHaveText('Progress vs plan');
  await expect(page.getByTestId('kpi-open')).toHaveText('12');
  await expect(page.getByTestId('kpi-behind')).toHaveText('7');

  // One site at a time.
  await page.getByTestId('site-P1').click();
  await expect(page.getByTestId('kpi-open')).toHaveText('3');
  await expect(page.getByTestId('est-P1-hv')).toContainText('Why:');
  await expect(page.getByTestId('est-P1-hv').locator('.band').first()).toBeVisible();
  await expectNoHorizontalScroll(page);

  // Accept: 70% -> 78%, no longer behind.
  await page.getByTestId('accept-P1-hv').click();
  await expect(page.getByTestId('est-P1-hv')).toContainText('Figure confirmed');
  await expect(page.getByTestId('kpi-open')).toHaveText('2');
  await expect(page.getByTestId('kpi-behind')).toHaveText('1');

  // Correct: a person sets 50% instead of the AI's 45%.
  await page.getByTestId('edit-P1-ev').click();
  await page.getByTestId('pct-P1-ev').fill('150');
  await expect(page.getByTestId('save-P1-ev')).toBeDisabled();
  await page.getByTestId('pct-P1-ev').fill('50');
  await page.getByTestId('save-P1-ev').click();
  await expect(page.getByTestId('est-P1-ev')).toContainText('Corrected to 50%');

  // Reject: the last confirmed figure stays.
  await page.getByTestId('est-P1-kt').getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(page.getByTestId('est-P1-kt')).toContainText('Estimate rejected');
  await expect(page.getByTestId('kpi-open')).toHaveText('0');
  await expectNoHorizontalScroll(page);

  await page.goto('/progress?lang=en&theme=light#step-2');
  await expect(page.getByTestId('done-P1-hv')).toHaveText('78% / 80%');
  await expect(page.getByTestId('done-P1-ev')).toHaveText('50% / 60%');
  await expect(page.getByTestId('done-P1-kt')).toHaveText('65% / 70%');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(3);
  await expect(log.first()).toContainText('Rejected');
  await expect(log.nth(1)).toContainText('40% → 50%');
  await expect(log.nth(2)).toContainText('70% → 78%');
  await expect(log.first().locator('small.muted').first()).not.toBeEmpty();
  await expectNoHorizontalScroll(page);

  // Saved through the mock API.
  await page.reload();
  await expect(page.locator('.audit li')).toHaveCount(3);
  await expect(page.getByTestId('kpi-open')).toHaveText('9');
  expect(errors).toEqual([]);
});

test('/progress: low-confidence estimates are flagged; Serbian at 360px', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/progress?lang=sr&theme=dark');
  await expect(page.locator('h1')).toHaveText('Напредак према плану');
  await expect(page.getByTestId('est-P3-ib')).toHaveClass(/flag/);
  await expect(page.getByTestId('est-P3-ib')).toContainText('Ниска сигурност');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
