import { expect, test } from '@playwright/test';

test.describe('bottom bar on phones', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('shows Home and the three areas, marks the current area, opens the drawer at an area', async ({ page }) => {
    await page.goto('/report?lang=en');
    const bar = page.getByTestId('bottombar');
    await expect(bar).toBeVisible();
    await expect(bar.locator('.bb-tab')).toHaveCount(4);
    await expect(page.getByTestId('bb-field')).toHaveAttribute('aria-current', 'true');
    await expect(page.getByTestId('bb-office')).not.toHaveAttribute('aria-current', /.*/);
    const box = await page.getByTestId('bb-office').boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);

    await page.getByTestId('bb-office').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Hours and billing' })).toBeInViewport();

    await page.keyboard.press('Escape');
    await page.getByTestId('bb-home').click();
    await expect(page).toHaveURL(/\/$|\/\?/);
    await expect(page.getByTestId('bb-home')).toHaveAttribute('aria-current', 'page');
  });
});

test('bottom bar is hidden from 900px', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?lang=en');
  await expect(page.getByTestId('bottombar')).toBeHidden();
});
