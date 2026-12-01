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
  // #37: rows lead with a type icon; a row routed to a module opens it through the chevron, an archived one has none.
  await expect(page.getByTestId('done-IN-6').locator('.st-ava svg')).toHaveCount(1);
  await expect(page.getByTestId('done-IN-6').locator('a.st-open-link')).toHaveAttribute('href', '/defects');
  await expect(page.getByTestId('done-IN-1').locator('a.st-open-link')).toHaveCount(0);
  await expect(page.getByTestId('done-IN-1').locator('.tag.ok')).toContainText('Архива · Отпремнице · P3');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('/inbox: the office asks for a reply draft, accepts or edits it, sends it itself and marks it sent', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/inbox?lang=en&theme=light');
  const replies = page.getByTestId('replies');
  await expect(replies).toContainText('No reply draft waiting');

  // Ask for both drafts: German text, summary in the viewer's language, reason and confidence.
  await page.getByTestId('ask-IN-4').getByRole('button', { name: 'Draft a reply (AI)' }).click();
  await page.getByTestId('ask-IN-6').getByRole('button', { name: 'Draft a reply (AI)' }).click();
  await expect(page.getByTestId('ask-IN-4')).toContainText('Reply draft requested');
  const kassel = replies.locator('#b-IN-4');
  await expect(kassel.locator('pre[lang="de"]')).toContainText('die Verteiler bis zum 18.12.2026 setzen kann');
  await expect(kassel.locator('.ib-sum[lang="en"]')).toContainText('set the boards by 18 Dec');
  await expect(kassel).toContainText('Why: The letter asks for exactly this confirmation');
  await expect(kassel).toContainText('88%');
  const leipzig = replies.locator('#b-IN-6');
  await expect(leipzig).toContainText('Low confidence: check facts and dates');

  // Accept the first as drafted; nothing is sent until the office marks it sent.
  await kassel.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(kassel).toContainText('Send it from the office mail');
  await expect(kpi(page, 'Replies to send')).toHaveText('1');
  await page.getByTestId('mark-sent-IN-4').click();
  await expect(page.getByTestId('sent-IN-4')).toContainText('Sent from the office mail');
  await expect(kpi(page, 'Replies to send')).toHaveText('0');

  // Edit the second: the edited German text is what is accepted.
  await page.getByTestId('reply-editbtn-IN-6').click();
  await page.getByTestId('reply-edit-IN-6').fill('Sehr geehrte Damen und Herren,\n\nwir melden uns bis Montag mit einem Termin.');
  await leipzig.getByRole('button', { name: 'Save and accept' }).click();
  await expect(page.getByTestId('reply-text-IN-6')).toContainText('wir melden uns bis Montag');
  await expect(leipzig).toContainText('Edited by the office');
  await expectNoHorizontalScroll(page);

  // Everything survives a reload and is in the log with who decided.
  await page.goto('/inbox?lang=en&theme=light#step-2');
  await page.reload();
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(5);
  await expect(log.first()).toContainText('Reply edited and accepted');
  await expect(log.nth(1)).toContainText('Marked as sent');
  await expect(log.nth(2)).toContainText('Reply accepted');
  await expect(log.first()).toContainText('AI 64%');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
