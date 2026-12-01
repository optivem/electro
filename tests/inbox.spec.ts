import { expect, test, type Page } from '@playwright/test';

// /inbox: incoming documents, the AI suggests type, site and handler; the office confirms or corrects.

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

test('/inbox: German letters stay German in every language, with a Serbian summary', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/inbox?lang=en&theme=dark');
  await expect(page.getByTestId('items').locator('article')).toHaveCount(8);
  const letter = page.getByTestId('item-IN-4');
  await expect(letter.locator('blockquote[lang="de"]')).toContainText('Verteilerräume im Bauteil B');
  await expect(letter.locator('.ib-sum[lang="sr"]')).toContainText('крилу Б');
  await expect(letter).toContainText('Summary in Serbian');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/inbox: confirming and correcting update the KPIs, the destination and the audit log', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/inbox?lang=sr&theme=light');
  await expect(kpi(page, 'Неразврстано')).toHaveText('8');
  await expect(kpi(page, 'Ниска сигурност')).toHaveText('2');
  await expect(kpi(page, 'Разврстано данас')).toHaveText('0');
  await expectNoHorizontalScroll(page);

  // Confirm the delivery note as suggested: archive of P3.
  const delivery = page.getByTestId('item-IN-1');
  await delivery.getByRole('button', { name: 'Потврди' }).click();
  await expect(delivery.locator('.tag')).toHaveText('Разврстано по предлогу');
  await expect(page.getByTestId('routed-IN-1')).toContainText('Архива · Отпремнице · P3');
  await expect(kpi(page, 'Неразврстано')).toHaveText('7');
  await expect(kpi(page, 'Разврстано данас')).toHaveText('1');

  // The site walk letter (low confidence) is a defect list: the office corrects the type.
  const walk = page.getByTestId('item-IN-6');
  await walk.getByRole('button', { name: 'Исправи' }).click();
  await page.getByTestId('type-IN-6').selectOption('defects');
  await walk.getByRole('button', { name: 'Сачувај и разврстај' }).click();
  await expect(walk.locator('.tag')).toHaveText('Разврстано уз исправку');
  await expect(page.getByTestId('routed-IN-6').getByRole('link')).toHaveAttribute('href', '/defects');
  await expect(kpi(page, 'Неразврстано')).toHaveText('6');
  await expect(kpi(page, 'Ниска сигурност')).toHaveText('1');
  await expect(kpi(page, 'Разврстано данас')).toHaveText('2');
  await expectNoHorizontalScroll(page);

  // The decisions survive a reload (saved through the mock API) and are in the log.
  await page.goto('/inbox?lang=sr&theme=light#step-2');
  await page.reload();
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(2);
  await expect(log.first()).toContainText('Исправљено');
  await expect(log.first()).toContainText('Писмо · P1 Лајпциг · Ана Т. → Листа недостатака · P1 Лајпциг · Ана Т.');
  await expect(log.nth(1)).toContainText('Потврђено');
  await expect(page.getByTestId('routed').locator('.tag.warn')).toHaveCount(6);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
