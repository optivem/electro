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

test('/safety: first-week induction: the foreman accepts the AI draft, the new worker confirms on his phone, all logged', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/safety?lang=en&theme=light#step-4');
  await expect(page.getByTestId('ind-banner')).toContainText('invented');
  await expect(page.getByTestId('ind-status')).toHaveText('AI draft waiting');
  await expect(page.getByTestId('ind-draft')).toContainText('84%');
  await expect(page.getByTestId('ind-draft-text')).toContainText('Милош К.');
  await expect(page.getByTestId('ind-draft-text')).toContainText('§ 8.1');
  await expect(page.getByTestId('inducted-milos')).toBeDisabled();
  await expectNoHorizontalScroll(page);

  await page.getByTestId('ind-draft').getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(page.getByTestId('ind-status')).toHaveText('Waiting for the worker');
  await expect(kpi(page, 'Waiting for the worker')).toHaveText('1');
  await page.getByTestId('inducted-milos').click();
  await expect(page.getByTestId('ind-worker-milos')).toContainText('Confirmed');
  await expect(page.getByTestId('ind-status')).toHaveText('Induction completed');
  await expect(kpi(page, 'Inductions completed')).toContainText('1');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(2);
  await expect(log.first()).toContainText('Confirmed by the worker');
  await expect(log.first()).toContainText('on his own phone');
  await expectNoHorizontalScroll(page);

  // The induction survives a reload; taking it back cancels the worker's confirmation (logged).
  await page.reload();
  await expect(page.getByTestId('ind-status')).toHaveText('Induction completed');
  await page.getByTestId('ind-draft').getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('ind-status')).toHaveText('AI draft waiting');
  await expect(page.locator('.audit li')).toHaveCount(4);
  await expect(page.locator('.audit li', { hasText: 'Confirmation cancelled' })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('/papers: a completed first-week induction on /safety shows in the safety-training column', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/safety?lang=en&theme=light#step-4');
  await page.getByTestId('ind-draft').getByRole('button', { name: 'Accept', exact: true }).click();
  await page.getByTestId('inducted-milos').click();
  await expect(page.getByTestId('ind-status')).toHaveText('Induction completed');

  await page.goto('/papers?lang=en&theme=light');
  await expect(page.getByTestId('card-milos').getByTestId('inducted')).toContainText('first-week induction completed');
  await expect(page.getByTestId('card-dejan').getByTestId('inducted')).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/safety: sites carry a building type and offer its extra topics', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/safety?lang=sr&theme=light');
  await expect(page.getByTestId('building-type')).toHaveAttribute('data-building', 'office');
  await expect(page.getByTestId('topic-dust')).toHaveCount(0);
  await expect(page.getByTestId('topic-crane')).toHaveCount(0);
  await page.getByTestId('site-P2').click();
  await expect(page.getByTestId('building-type')).toHaveAttribute('data-building', 'hospital');
  await expect(page.getByTestId('topic-dust')).toBeVisible();
  await expect(page.getByTestId('topic-medgas')).toBeVisible();
  await expect(page.getByTestId('topic-crane')).toHaveCount(0);
  await page.getByTestId('site-P3').click();
  await expect(page.getByTestId('building-type')).toHaveAttribute('data-building', 'industrial');
  await expect(page.getByTestId('topic-crane')).toBeVisible();
  await expect(page.getByTestId('topic-dust')).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  expect(errors, 'console errors').toEqual([]);
});

test('/safety: on the phone the briefing decision stays in a bottom bar while the draft is read', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/safety?lang=sr&theme=light');
  await page.getByTestId('topic-ladders').check();
  await page.getByTestId('topic-live').check();
  await page.goto('/safety?lang=sr&theme=light#step-2');
  await page.getByTestId('draft').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  const bar = page.locator('.sticky-action[data-sticky="on"]');
  await expect(bar).toHaveCount(1);
  const b = await bar.boundingBox();
  // Directly above the bottom bar (Home · Field · Office · Planning).
  const barTop = (await page.getByTestId('bottombar').boundingBox())!.y;
  expect(Math.round(b!.y + b!.height)).toBe(Math.round(barTop));
  await bar.getByRole('button', { name: 'Прихвати', exact: true }).click();
  await expect(page.getByTestId('kpi-status')).toHaveText('Прихваћен');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('.sticky-action[data-sticky="on"]')).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
