import { expect, test, type Page } from '@playwright/test';

// /crew: crew plan per site and week, AI conflicts with a suggested swap, decided and logged by a person.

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

test('/crew: a card per site with its crew and papers; next week shows the conflicts', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/crew?lang=sr&theme=light');
  await expect(page.getByTestId('sites').locator('> li')).toHaveCount(3);
  await expect(kpi(page, 'Распоређених радника')).toHaveText('6');
  await expect(kpi(page, 'Папири у ризику')).toHaveText('3');
  await expect(page.getByTestId('site-P1')).toContainText('Пословођа: Марко П.');
  await expect(page.getByTestId('posting-milos-P3')).toContainText('Потврда о осигурању (RS–DE): нема');
  await expectNoHorizontalScroll(page);

  await page.locator('[data-week="next"]').click();
  await expect(page.getByTestId('site-P1')).toContainText('Нема пословође ове недеље');
  await expect(page.getByTestId('posting-milos-P1')).toContainText('На два градилишта');
  await expect(page.getByTestId('posting-nenad-P2')).toContainText('истиче 12.12.2026, током распореда');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/crew: accepting, editing and rejecting swaps update the KPI and the audit log', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/crew?lang=en&theme=dark#step-2');
  await expect(kpi(page, 'Conflicts open')).toHaveText('3');

  const double = page.getByTestId('conflict-C-milos-double');
  await double.getByRole('button', { name: 'Accept swap' }).click();
  await expect(double.locator('.ai-btns .tag')).toHaveText('Swap accepted');
  await expect(kpi(page, 'Conflicts open')).toHaveText('2');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(1);
  await expect(log.first()).toContainText('Swap accepted');
  await expect(log.first()).toContainText('Office');

  // The project lead edits the low-confidence swap before accepting it.
  await page.getByRole('button', { name: 'Project lead' }).click();
  const foreman = page.getByTestId('conflict-C-p1-foreman');
  await foreman.getByRole('button', { name: 'Edit' }).click();
  await page.getByTestId('edit-C-p1-foreman').fill('Dejan S. leads P1 from 30 Nov; Petar V. renews his training first.');
  await foreman.getByRole('button', { name: 'Accept with changes' }).click();
  await expect(foreman.locator('.ai-btns .tag')).toHaveText('Accepted with changes');
  await expect(kpi(page, 'Conflicts open')).toHaveText('1');
  await expect(log.first()).toContainText('Project lead');
  await expect(log.first()).toContainText('Dejan S. leads P1');

  await page.getByTestId('conflict-C-nenad-visa').getByRole('button', { name: 'Reject' }).click();
  await expect(kpi(page, 'Conflicts open')).toHaveText('0');
  await expect(log).toHaveCount(3);
  await expectNoHorizontalScroll(page);

  // The decisions survive a reload (saved through the mock API).
  await page.reload();
  await expect(page.locator('.audit li')).toHaveCount(3);
  await expect(kpi(page, 'Conflicts open')).toHaveText('0');
  expect(errors).toEqual([]);
});
