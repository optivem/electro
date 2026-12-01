import { expect, test, type Page } from '@playwright/test';

// /safety: the foreman picks topics, accepts the AI's Serbian briefing, every worker confirms on his phone.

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

test('/safety: topics, accepted briefing and one confirmation per worker update the KPIs and the log', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/safety?lang=sr&theme=light');
  await expect(page.getByTestId('kpi-status')).toHaveText('Још нема тема');
  await page.getByTestId('topic-ladders').check();
  await page.getByTestId('topic-live').check();
  await expect(page.getByTestId('kpi-status')).toHaveText('AI нацрт чека');
  await expectNoHorizontalScroll(page);

  await page.goto('/safety?lang=sr&theme=light#step-2');
  await expect(page.getByTestId('draft-text')).toContainText('Мердевине');
  await expect(page.getByTestId('draft-text')).toContainText('§ 5.2');
  await page.getByTestId('draft').getByRole('button', { name: 'Прихвати', exact: true }).click();
  await expect(page.getByTestId('draft').locator('.tag', { hasText: 'Брифинг прихваћен' })).toBeVisible();
  await expect(page.getByTestId('kpi-status')).toHaveText('Прихваћен');
  await expectNoHorizontalScroll(page);

  await page.goto('/safety?lang=sr&theme=light#step-3');
  await expect(kpi(page, 'Радника потврдило')).toContainText('0');
  await expect(kpi(page, 'Недостаје потврда')).toHaveText('2');
  await page.getByTestId('confirm-marko').click();
  await expect(page.getByTestId('worker-marko')).toContainText('Потврдио у');
  await expect(kpi(page, 'Недостаје потврда')).toHaveText('1');
  await expect(page.getByTestId('missing')).toContainText('Стефан И.');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(2);
  await expect(log.first()).toContainText('Марко П.');
  await expectNoHorizontalScroll(page);

  // The confirmations survive a reload (saved through the mock API).
  await page.reload();
  await expect(kpi(page, 'Недостаје потврда')).toHaveText('1');
  await expect(page.locator('.audit li')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('/safety: an edited briefing is logged, and taking it back cancels the confirmations', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/safety?lang=en&theme=dark');
  await page.getByTestId('site-P3').click();
  await page.getByTestId('topic-scaffold').check();

  await page.goto('/safety?lang=en&theme=dark#step-2');
  await page.getByTestId('site-P3').click();
  await expect(page.getByTestId('draft')).toContainText('82%');
  await page.getByTestId('draft-edit-btn').click();
  await page.getByTestId('draft-edit').fill('Скела само са зеленом ознаком.');
  await page.getByRole('button', { name: 'Accept with changes' }).click();
  await expect(page.getByTestId('draft-text')).toHaveText('Скела само са зеленом ознаком.');

  await page.goto('/safety?lang=en&theme=dark#step-3');
  await page.getByTestId('site-P3').click();
  await page.getByTestId('confirm-dejan').click();
  await page.getByTestId('confirm-milos').click();
  await expect(kpi(page, 'Confirmations missing')).toHaveText('0');
  await expect(page.getByText('The whole crew has confirmed')).toBeVisible();

  await page.goto('/safety?lang=en&theme=dark#step-2');
  await page.getByTestId('site-P3').click();
  await page.getByTestId('draft').getByRole('button', { name: 'Undo' }).click();
  await page.goto('/safety?lang=en&theme=dark#step-3');
  await page.getByTestId('site-P3').click();
  await expect(kpi(page, 'Confirmations missing')).toHaveText('2');
  await expect(page.locator('.audit li', { hasText: 'Confirmation cancelled' })).toHaveCount(2);
  await expect(page.locator('.audit li', { hasText: 'Accepted with changes' })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('/papers: a confirmed site briefing on /safety shows in the safety-training column', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/safety?lang=en&theme=light');
  await page.getByTestId('topic-ladders').check();
  await page.goto('/safety?lang=en&theme=light#step-2');
  await page.getByTestId('draft').getByRole('button', { name: 'Accept', exact: true }).click();
  await page.goto('/safety?lang=en&theme=light#step-3');
  await page.getByTestId('confirm-marko').click();
  await expect(page.getByTestId('worker-marko')).toBeVisible();

  await page.goto('/papers?lang=en&theme=light');
  await expect(page.getByTestId('card-marko').getByTestId('briefed')).toContainText('site briefing confirmed');
  await expect(page.getByTestId('card-dejan').getByTestId('briefed')).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
