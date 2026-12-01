import { expect, test, type Page } from '@playwright/test';

// /defects: German list with the AI's translation, per-foreman split, closing with a photo,
// and the AI's German closure message that the office edits, approves and marks sent. Every step is logged.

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

test('/defects: the list shows original, translation with confidence, and splits per foreman', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/defects?lang=sr&theme=light#step-1');
  await expect(page.getByTestId('kpi-open')).toHaveText('3');
  const list = page.getByTestId('list');
  await expect(list).toContainText('Türdichtung Feld 5 beschädigt.');
  await expect(list).toContainText('74%');
  await expect(list).toContainText('провери оригинал');
  await list.getByTestId('who-marko').click();
  await expect(list.locator('tbody tr')).toHaveCount(1);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/defects: a defect closes only with a photo; closing updates KPIs and the log', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/defects?lang=sr&theme=light#step-2');
  await expect(page.getByTestId('close-M-4.1')).toBeDisabled();
  await page.getByTestId('photo-M-4.1').click();
  await page.getByTestId('close-M-4.1').click();
  await expect(page.getByTestId('kpi-open')).toHaveText('2');
  await expect(page.getByTestId('kpi-closed')).toHaveText('3');
  // List 4 now has a closed point, so a second closure message waits to be sent.
  await expect(page.getByTestId('kpi-waiting')).toHaveText('2');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(2);
  await expect(log.first()).toContainText('Недостатак затворен');
  await expect(log.first()).toContainText('Марко П.');
  await expectNoHorizontalScroll(page);

  await page.reload();
  await expect(page.getByTestId('kpi-open')).toHaveText('2');
});

test('/defects: the office edits, approves and marks the closure message sent; the AI never sends', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/defects?lang=de&theme=dark#step-3');
  const drafts = page.getByTestId('drafts');
  await expect(drafts).toContainText('93%');
  await expect(page.getByTestId('draft-ML-7')).toContainText('Mängelliste Nr. 7');
  await page.getByTestId('edit-ML-7').click();
  await drafts.locator('textarea').fill('Mängelbeseitigung, Mängelliste Nr. 7 (vom Büro geändert)');
  await drafts.getByRole('button', { name: 'Speichern und freigeben' }).click();
  await expect(page.getByTestId('draft-ML-7')).toContainText('vom Büro geändert');
  await expect(page.getByTestId('kpi-waiting')).toHaveText('1');
  await page.getByTestId('mark-ML-7').click();
  await expect(page.getByTestId('sent-ML-7')).toBeVisible();
  await expect(page.getByTestId('kpi-waiting')).toHaveText('0');
  await expect(page.locator('.audit li').first()).toContainText('Als an die Bauleitung gesendet markiert');
  await expect(page.locator('.audit li')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('/defects: the plan shows a pin per defect with a legend; a pin opens the detail; closed ones show before and after', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/defects?lang=en&theme=light#step-1');
  await page.getByTestId('view-plan').click();
  const plan = page.getByTestId('plan');
  await expect(plan).toBeVisible();
  await expect(page.getByTestId('list')).toHaveCount(0);
  await expect(plan.locator('svg')).toBeVisible();
  // Site P1 first: two open pins, a legend with the three states.
  await expect(plan.locator('.df-pin')).toHaveCount(2);
  await expect(page.getByTestId('plan-legend')).toContainText('open');
  await expect(page.getByTestId('plan-legend')).toContainText('in progress');
  await expect(page.getByTestId('plan-legend')).toContainText('closed');
  const box = await page.getByTestId('pin-M-4.1').boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(40);
  expect(box!.height).toBeGreaterThanOrEqual(40);
  await expectNoHorizontalScroll(page);

  // Attaching the photo turns the pin into "in progress"; closing it into "closed".
  await page.getByTestId('pin-M-4.1').click();
  const detail = page.getByTestId('plan-detail');
  await expect(detail).toContainText('Cable tray on the 4th floor');
  await expect(page.getByTestId('before-after')).toHaveCount(0);
  await detail.getByTestId('photo-M-4.1').click();
  await expect(page.getByTestId('pin-M-4.1')).toHaveAttribute('aria-label', /in progress/);
  await detail.getByTestId('close-M-4.1').click();
  await expect(page.getByTestId('pin-M-4.1')).toHaveAttribute('aria-label', /closed/);
  const ba = page.getByTestId('before-after');
  await expect(ba).toBeVisible();
  const figs = ba.locator('figure');
  await expect(figs).toHaveCount(2);
  const a = await figs.nth(0).boundingBox();
  const b = await figs.nth(1).boundingBox();
  expect(b!.y).toBeGreaterThan(a!.y + a!.height - 1); // stacked at 360px
  await expectNoHorizontalScroll(page);

  // Site P2 has a closed defect from the start: before and after side by side on a wider screen.
  await page.setViewportSize({ width: 768, height: 900 });
  await plan.getByTestId('plan-site-P2').click();
  await expect(plan.locator('.df-pin')).toHaveCount(3);
  await page.getByTestId('pin-M-7.1').click();
  const ba2 = page.getByTestId('before-after');
  const f2 = ba2.locator('figure');
  const c = await f2.nth(0).boundingBox();
  const e = await f2.nth(1).boundingBox();
  expect(Math.abs(c!.y - e!.y)).toBeLessThan(2);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/defects: the closing photo is a large tile that opens in a lightbox', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/defects?lang=de&theme=dark#step-2');
  const thumb = page.getByTestId('thumb-M-7.1');
  const card = await page.getByTestId('defect-M-7.1').boundingBox();
  const box = await thumb.boundingBox();
  expect(box!.width, 'full width of the card on the phone').toBeGreaterThan(card!.width - 40);
  await thumb.click();
  const lb = page.getByTestId('thumb-M-7.1-lightbox');
  await expect(lb.getByRole('heading')).toHaveText('Beschriftung, Feld 3');
  const close = lb.getByRole('button', { name: 'Foto schließen' });
  expect((await close.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await close.click();
  await expect(lb).toBeHidden();
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
