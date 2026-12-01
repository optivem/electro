import { expect, test, type Page } from '@playwright/test';

// Role picker: four invented people, settable with ?role=, saved; actions the role may not do are disabled with a reason,
// and the audit log records the picked person as who decided.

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

test('role: foreman by default, ?role= sets and saves it, the picker changes it', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?lang=en&theme=light');
  const top = page.getByTestId('role-select-top');
  await expect(top).toHaveValue('foreman');
  await expectNoHorizontalScroll(page);

  await page.goto('/roles?lang=en&theme=light&role=office');
  await expect(page.locator('tr[data-current]')).toHaveAttribute('data-role', 'office');
  await page.goto('/roles?lang=en&theme=light');
  await expect(page.getByTestId('role-select-top')).toHaveValue('office');

  await page.getByTestId('role-select-top').selectOption('electrician');
  await expect(page.locator('tr[data-current]')).toHaveAttribute('data-role', 'electrician');
  expect(errors).toEqual([]);
});

test('role: the office may not close a defect; the foreman sends the report and the log names him', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/defects?lang=en&theme=light&role=office#step-2');
  const close = page.getByTestId('close');
  await expect(close.locator('[data-role-blocked="close-defect"]')).toContainText('Not allowed for Office');
  await expect(close.locator('[data-testid^="close-"]').first()).toBeDisabled();
  await expectNoHorizontalScroll(page);

  await page.goto('/report?lang=en&theme=light&role=foreman#step-1');
  const phone = page.getByTestId('phone');
  await expect(phone.locator('[data-role-blocked]')).toHaveCount(0);
  await phone.getByRole('button').first().click();
  await page.goto('/report?lang=en&theme=light#step-4');
  await expect(page.locator('.audit li').first()).toContainText('Marko P. (Foreman)');
  expect(errors).toEqual([]);
});

test('role: the electrician may not send the daily report or decide who travels', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/report?lang=sr&theme=dark&role=electrician#step-1');
  const phone = page.getByTestId('phone');
  await expect(phone.locator('[data-role-blocked="send-report"]')).toBeVisible();
  await expect(phone.getByRole('button').first()).toBeDisabled();

  await page.goto('/papers?lang=de&theme=light#step-3');
  await expect(page.locator('[data-role-blocked="who-travels"]')).toContainText('Nicht erlaubt für Elektriker');
  await expect(page.getByTestId('warning-W-nenad-visa').getByRole('button').first()).toBeDisabled();
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
