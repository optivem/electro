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
  await expect(kpi(page, 'Распоређених радника')).toHaveText('7');
  await expect(kpi(page, 'Папири у ризику')).toHaveText('4');
  await expect(kpi(page, 'Помоћници без електромонтера')).toHaveText('1');
  // #26: Miloš works on P3 next to the foreman only, so he has no fitter.
  await expect(page.getByTestId('pair-milos-P3')).toContainText('Милош К.: нема електромонтера');
  await expect(page.getByTestId('site-P1')).toContainText('Пословођа: Марко П.');
  await expect(page.getByTestId('posting-milos-P3')).toContainText('Потврда о осигурању (RS–DE): нема');
  // #37: each crew row leads with the worker's initials (decorative).
  await expect(page.getByTestId('posting-milos-P3').locator('.st-ava')).toHaveText('МК');
  await expect(page.getByTestId('posting-milos-P3').locator('.st-ava')).toHaveAttribute('aria-hidden', 'true');
  await expectNoHorizontalScroll(page);

  await page.locator('[data-week="next"]').click();
  await expect(page.getByTestId('site-P1')).toContainText('Нема пословође ове недеље');
  await expect(page.getByTestId('posting-milos-P1')).toContainText('На два градилишта');
  await expect(page.getByTestId('posting-nenad-P2')).toContainText('истиче 12.12.2026, током распореда');
  await expect(page.getByTestId('pair-milos-P1')).toContainText('Милош К. + Стефан И.');
  await expect(page.getByTestId('pair-luka-P2')).toContainText('Лука М. + Иван Р.');
  // #28: the apply-by rule of /papers: travel 5 Dec - 4 weeks - 1 week = 31 Oct, passed.
  await expect(page.getByTestId('posting-luka-P2').getByTestId('apply-by')).toHaveText('предати до 31.10.: прошло');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/crew: accepting, editing and rejecting swaps update the KPI and the audit log', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/crew?lang=en&theme=dark#step-2');
  await expect(kpi(page, 'Conflicts open')).toHaveText('5');

  const double = page.getByTestId('conflict-C-milos-double');
  await double.getByRole('button', { name: 'Accept swap' }).click();
  await expect(double.locator('.ai-btns .tag')).toHaveText('Swap accepted');
  await expect(kpi(page, 'Conflicts open')).toHaveText('4');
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
  await expect(kpi(page, 'Conflicts open')).toHaveText('3');
  await expect(log.first()).toContainText('Project lead');
  await expect(log.first()).toContainText('Dejan S. leads P1');

  await page.getByTestId('conflict-C-nenad-visa').getByRole('button', { name: 'Reject' }).click();
  await expect(kpi(page, 'Conflicts open')).toHaveText('2');
  await expect(log).toHaveCount(3);
  await expectNoHorizontalScroll(page);

  // The decisions survive a reload (saved through the mock API).
  await page.reload();
  await expect(page.locator('.audit li')).toHaveCount(3);
  await expect(kpi(page, 'Conflicts open')).toHaveText('2');
  expect(errors).toEqual([]);
});

test('/crew: a helper without a fitter gets a suggested fitter; the apply-by rule flags papers not applied for', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/crew?lang=en&theme=light#step-2');
  const pair = page.getByTestId('conflict-C-milos-pair');
  await expect(pair).toContainText('Helper without an electrician');
  await expect(pair).toContainText('Suggested electrician: Ivan R.');
  await expect(pair).toContainText('72%');
  await pair.getByRole('button', { name: 'Edit' }).click();
  await page.getByTestId('edit-C-milos-pair').fill('Pair Miloš with Stefan I. from 7 Dec; until then only trays and cables.');
  await pair.getByRole('button', { name: 'Accept with changes' }).click();
  await expect(pair.locator('.ai-btns .tag')).toHaveText('Accepted with changes');
  await expect(page.locator('.audit li').first()).toContainText('Pair Miloš with Stefan I.');

  const rule = page.getByTestId('rule-C-luka-visa');
  await expect(rule).toContainText('apply by 31.10., passed 27 days ago');
  await expect(rule).toContainText('invented demo value');
  await page.getByTestId('conflict-C-luka-visa').getByRole('button', { name: 'Reject' }).click();
  await expect(page.locator('.audit li')).toHaveCount(2);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/crew: skills per worker and the helper-to-fitter checklist; changes and the AI next step are logged with who', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/crew?lang=en&theme=light&role=foreman#step-3');
  await expect(page.getByTestId('progress-milos')).toContainText('3 of 6 steps');
  await expect(page.getByTestId('skill-milos-sockets')).toContainText('Only with an electrician');

  // The AI suggests the next step with reason and confidence; the foreman accepts it.
  const s = page.getByTestId('suggestion-S-milos-sockets');
  await expect(s).toContainText('81%');
  await s.getByRole('button', { name: 'Accept' }).click();
  await expect(page.getByTestId('skill-milos-sockets')).toContainText('May do alone');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(2);
  await expect(log.first()).toContainText('Marko P.');

  // A checklist step and a manual change.
  await page.getByTestId('step-milos-board').check();
  await expect(page.getByTestId('progress-milos')).toContainText('4 of 6 steps');
  await page.getByTestId('skill-luka-trays').getByRole('button', { name: 'Allow alone' }).click();
  await expect(page.getByTestId('skill-luka-trays')).toContainText('May do alone');
  await expect(log).toHaveCount(4);
  await expect(log.first()).toContainText('Luka M.');
  await expectNoHorizontalScroll(page);

  await page.reload();
  await expect(page.locator('.audit li')).toHaveCount(4);
  await expect(page.getByTestId('progress-milos')).toContainText('4 of 6 steps');
  await expect(page.getByTestId('skill-milos-sockets')).toContainText('May do alone');
  expect(errors).toEqual([]);
});
