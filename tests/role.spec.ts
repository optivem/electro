import { expect, test, type Page } from '@playwright/test';

// Role picker: six invented people (helper, fitter, foreman, technical administrator, office, project manager), settable with
// ?role=, saved; actions the role may not do are disabled with a reason, and the audit log records the picked person as who decided.
// From 900px the picker and the language / theme switch sit in a slim bar at the top right of the content, not in the sidebar.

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
  await expect(page.locator('[data-current]')).toHaveAttribute('data-role', 'office');
  await page.goto('/roles?lang=en&theme=light');
  await expect(page.getByTestId('role-select-top')).toHaveValue('office');

  await page.getByTestId('role-select-top').selectOption('techAdmin');
  await expect(page.locator('[data-current]')).toHaveAttribute('data-role', 'techAdmin');
  await expect(page.locator('[data-current]')).toContainText('Tamara Lj.');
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
  await phone.locator('.sticky-action').last().getByRole('button').first().click();
  await page.goto('/report?lang=en&theme=light#step-4');
  await expect(page.locator('.audit li').first()).toContainText('Marko P. (Foreman)');
  expect(errors).toEqual([]);
});

test('role: the helper may not send the daily report or decide who travels', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/report?lang=sr&theme=dark&role=helper#step-1');
  const phone = page.getByTestId('phone');
  await expect(phone.locator('[data-role-blocked="send-report"]')).toBeVisible();
  await expect(phone.locator('.sticky-action').last().getByRole('button').first()).toBeDisabled();

  await page.goto('/papers?lang=de&theme=light#step-3');
  await expect(page.locator('[data-role-blocked="who-travels"]')).toContainText('Nicht erlaubt für Elektrohelfer');
  await expect(page.getByTestId('warning-W-nenad-visa').getByRole('button').first()).toBeDisabled();
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('role: a saved electrician from an older version becomes the fitter', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?lang=en&theme=light');
  await page.evaluate(() => localStorage.setItem('electro.role', 'electrician'));
  await page.goto('/roles?lang=en&theme=light');
  await expect(page.getByTestId('role-select-top')).toHaveValue('fitter');
  await expect(page.locator('[data-current]')).toHaveAttribute('data-role', 'fitter');
  expect(await page.evaluate(() => localStorage.getItem('electro.role'))).toBe('fitter');
  await page.goto('/roles?lang=en&theme=light&role=electrician');
  await expect(page.getByTestId('role-select-top')).toHaveValue('fitter');
  expect(errors).toEqual([]);
});

test('role: from 900px role, language and theme sit in the top bar of the content, not in the sidebar', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/roles?lang=en&theme=light&role=projectLead');
  const bar = page.getByTestId('deskbar');
  await expect(bar).toBeVisible();
  await expect(page.locator('.sidebar select, .sidebar .segmented')).toHaveCount(0);
  const box = await bar.boundingBox();
  const select = await bar.getByTestId('role-select-side').boundingBox();
  expect(box && box.y).toBe(0);
  expect(select && box && select.x + select.width > box.x + box.width / 2, 'picker on the right').toBe(true);
  await expect(bar.getByTestId('role-select-side')).toHaveValue('projectLead');
  await bar.getByTestId('role-select-side').selectOption('foreman');
  await expect(page.locator('[data-current]')).toHaveAttribute('data-role', 'foreman');
  await bar.getByTestId('lang-de').click();
  await expect(page.locator('h1')).toHaveText('Rollen');
  await bar.getByTestId('theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expectNoHorizontalScroll(page);

  await page.setViewportSize({ width: 360, height: 800 });
  await expect(bar).toBeHidden();
  await expect(page.getByTestId('role-select-top')).toHaveValue('foreman');
  expect(errors).toEqual([]);
});
