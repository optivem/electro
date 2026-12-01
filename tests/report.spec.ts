import { expect, test, type Page } from '@playwright/test';

// /report: the foreman's photos are large tiles that open in a lightbox, and on phones "Confirm and send"
// stays in a bar at the bottom of the screen until its own place scrolls into view.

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

test('/report: photos are full-width tiles on the phone and open in a lightbox with a 44px close button', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/report?lang=en&theme=light#step-1');
  const thumb = page.getByTestId('photo-0');
  await expect(thumb).toBeVisible();
  const phone = await page.getByTestId('phone').boundingBox();
  const box = await thumb.boundingBox();
  expect(box!.width, 'photo spans the phone').toBeGreaterThan(phone!.width - 60);

  await thumb.click();
  const box2 = page.getByTestId('photo-0-lightbox');
  await expect(box2).toBeVisible();
  await expect(box2.getByRole('heading')).toHaveText('Panel 3 wired');
  const close = box2.getByRole('button', { name: 'Close photo' });
  const c = await close.boundingBox();
  expect(c!.width).toBeGreaterThanOrEqual(44);
  expect(c!.height).toBeGreaterThanOrEqual(44);
  await close.click();
  await expect(box2).toBeHidden();
  await expect(thumb).toBeFocused();

  // Escape closes it too.
  await thumb.click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('photo-0-lightbox')).toBeHidden();
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/report: on the phone "Confirm and send" sits in a bottom bar while the report is read, and docks at its place', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/report?lang=en&theme=light#step-1');
  await page.getByTestId('phone').evaluate((el) => el.scrollIntoView({ block: 'start' }));

  const bar = page.locator('.sticky-action[data-sticky="on"]');
  await expect(bar).toHaveCount(1);
  const b = await bar.boundingBox();
  // Directly above the bottom bar (Home · Field · Office · Planning).
  const barTop = (await page.getByTestId('bottombar').boundingBox())!.y;
  expect(Math.round(b!.y + b!.height), 'sticky action right above the bottom bar').toBe(Math.round(barTop));
  // The page gets room for the bar.
  await expect(page.locator('html')).toHaveClass(/has-sticky-action/);

  await bar.getByRole('button', { name: 'Confirm and send' }).click();
  await expect(bar.locator('.tag.approved')).toBeVisible();

  // Scrolled to the end: the action is back in its place and the bar is gone.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('.sticky-action[data-sticky="on"]')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/has-sticky-action/);
  await expectNoHorizontalScroll(page);

  // Desktop: always inline.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTestId('phone').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await expect(page.locator('.sticky-action[data-sticky="on"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
