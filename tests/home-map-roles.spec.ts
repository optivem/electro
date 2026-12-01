import { expect, test, type Page } from '@playwright/test';

// Home, automation map and roles: content checks at phone and desktop width.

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

for (const width of [360, 1280] as const) {
  test(`home: sites with report status and module cards @${width}px`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/?lang=sr&theme=light');
    await expect(page.locator('h1')).toHaveText('Почетна');
    await expect(page.locator('[data-report]')).toHaveCount(4);
    await expect(page.locator('[data-report="missing"]')).toHaveText('још није послат');
    await expect(page.locator('[data-module]')).toHaveCount(15);
    await page.locator('[data-module="roles"]').click();
    await expect(page.locator('h1')).toHaveText('Улоге');
    await expectNoHorizontalScroll(page);
    expect(errors, 'console errors').toEqual([]);
  });

  test(`automation map: quadrant and ranked list @${width}px`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/automation-map?lang=de&theme=dark');
    await expect(page.locator('h1')).toHaveText('Automatisierungskarte');
    await expect(page.getByTestId('quadrant')).toBeVisible();
    await expect(page.locator('[data-quadrant="first"] li')).toHaveCount(4);
    await expect(page.locator('[data-process]').first()).toHaveAttribute('data-process', 'report');
    await expect(page.locator('[data-process]').last()).toHaveAttribute('data-process', 'offers');
    await expectNoHorizontalScroll(page);
    expect(errors, 'console errors').toEqual([]);
  });

  test(`roles: the AI has no send, sign or approve right @${width}px`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/roles?lang=sr&theme=light');
    await expect(page.locator('h1')).toHaveText('Улоге');
    await expect(page.locator('[data-role]')).toHaveCount(7);
    await expect(page.locator('tr[data-action]')).toHaveCount(10);
    await expect(page.locator('[data-cell-role="ai"] [data-level="yes"], [data-cell-role="ai"] [data-level="limited"]')).toHaveCount(0);
    await expect(page.locator('tr[data-action="approve-nachtrag"] [data-level="yes"]')).toHaveCount(1);
    await expect(page.locator('tr[data-action="sign-handover"] [data-cell-role="projectLead"] [data-level="yes"]')).toHaveCount(1);
    await expect(page.getByTestId('ai-never')).toContainText('слање, потпис, одобрење');
    await expectNoHorizontalScroll(page);
    expect(errors, 'console errors').toEqual([]);
  });
}

test('home: technical administrator sees the "waiting for me" queue and follows a link', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?lang=en&theme=light&role=foreman');
  await expect(page.locator('[data-techadmin-queue]')).toHaveCount(0);
  await page.goto('/?lang=en&theme=light&role=techAdmin');
  await expect(page.locator('[data-techadmin-queue]')).toBeVisible();
  await expect(page.locator('[data-techadmin-row="inbox"]')).toBeVisible();
  await expect(page.locator('[data-techadmin-row="regie"]')).toBeVisible();
  await page.locator('[data-techadmin-row="inbox"] a').click();
  await expect(page).toHaveURL(/\/inbox/);
  expect(errors, 'console errors').toEqual([]);
});
