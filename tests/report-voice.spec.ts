import { test, expect } from '@playwright/test';

test('/report: the voice message appears after a simulated recording; skip and record again work', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/report?lang=sr&theme=light#step-1');
  await expect(page.getByTestId('voice')).toHaveCount(0);
  await page.getByTestId('mic').click();
  await expect(page.getByTestId('mic-stop')).toBeVisible();
  await expect(page.getByTestId('voice')).toBeVisible({ timeout: 6000 });
  await expect(page.getByTestId('drafted')).toBeVisible();
  await page.getByTestId('mic-again').click();
  await page.getByTestId('mic-stop').click();
  await expect(page.getByTestId('voice')).toBeVisible();
});
