import { expect, test, type Locator, type Page } from '@playwright/test';

// /handover: readiness per section from the defect list and the test report, the AI's German Abnahmeprotokoll draft
// that the project lead approves, and the signatures of the customer and the project lead. Every step is logged.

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

/** Draws a zigzag on a signature pad with the mouse (pointer events, like a finger on the phone). */
async function sign(page: Page, pad: Locator) {
  await pad.scrollIntoViewIfNeeded();
  const b = await pad.boundingBox();
  if (!b) throw new Error('signature pad not visible');
  await page.mouse.move(b.x + b.width * 0.1, b.y + b.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + b.width * (0.1 + i * 0.06), b.y + b.height * (i % 2 ? 0.3 : 0.7));
  await page.mouse.up();
}

test('/handover: one section ready, the blocked ones say why', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/handover?lang=sr&theme=light#step-1');
  await expect(page.getByTestId('kpi-ready')).toHaveText('1/3');
  await expect(page.getByTestId('section-A1')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByTestId('section-A2').locator('[data-validation="defects_open"]')).toContainText('M-4.1');
  await expect(page.getByTestId('section-A3').locator('[data-validation="report_released"]')).toBeVisible();
  await expectNoHorizontalScroll(page);
  expect(errors, 'console errors').toEqual([]);
});

test('/handover: the project lead approves the draft, then customer and project lead sign', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/handover?lang=en&theme=dark#step-2');

  // The draft is German in every language, with its reason and confidence; blocked sections get no draft.
  const draft = page.getByTestId('draft-A1');
  await expect(page.getByTestId('draft-doc-A1')).toContainText('Abnahmeprotokoll (Entwurf)');
  await expect(draft).toContainText('92%');
  await expect(page.getByTestId('notready-A2')).toBeVisible();

  // Edit: an empty text is refused, an edited one is saved and approved.
  await page.getByTestId('draft-edit-A1').click();
  await draft.getByTestId('draft-text').fill('');
  await draft.getByTestId('draft-save').click();
  await expect(draft.locator('[data-validation="draft_empty"]')).toBeVisible();
  await draft.getByTestId('draft-text').fill('Abnahmeprotokoll (Entwurf)\nBauvorhaben: Logistikzentrum Nürnberg\nErgebnis: ohne Vorbehalt abgenommen.');
  await draft.getByTestId('draft-save').click();
  await expect(page.getByTestId('kpi-drafts')).toHaveText('1/1');
  await expect(page.locator('.audit li')).toHaveCount(1);

  // Sign: an empty pad is refused; a drawn signature counts.
  await page.goto('/handover?lang=en&theme=dark#step-3');
  await expect(page.getByTestId('kpi-signatures')).toHaveText('0/2');
  await page.getByTestId('sign-A1-customer-save').click();
  await expect(page.getByTestId('signer-A1-customer').locator('[data-validation="signature_missing"]')).toBeVisible();
  await sign(page, page.getByTestId('pad-A1-customer'));
  await page.getByTestId('sign-A1-customer-save').click();
  await expect(page.getByTestId('signed-A1-customer')).toBeVisible();
  await expect(page.getByTestId('kpi-signatures')).toHaveText('1/2');
  await expect(page.getByTestId('handed-A1')).toHaveAttribute('data-handed', 'false');

  await sign(page, page.getByTestId('pad-A1-lead'));
  await page.getByTestId('sign-A1-lead-save').click();
  await expect(page.getByTestId('kpi-signatures')).toHaveText('2/2');
  await expect(page.getByTestId('kpi-handed')).toHaveText('1/1');
  await expect(page.getByTestId('handed-A1')).toHaveAttribute('data-handed', 'true');
  await expect(page.getByTestId('protocol-A1')).toContainText('unterschrieben von K. Albers');
  await expect(page.getByTestId('protocol-A1')).toContainText('Abnahme erklärt');
  await expect(page.locator('.audit li')).toHaveCount(3);
  await expectNoHorizontalScroll(page);

  // Taking a signature back is logged and the section is no longer handed over.
  await page.getByTestId('unsign-A1-lead').click();
  await expect(page.getByTestId('kpi-handed')).toHaveText('0/1');
  await expect(page.locator('.audit li')).toHaveCount(4);

  expect(errors, 'console errors').toEqual([]);
});

test('/handover: on the phone the draft decision stays in a bottom bar while the long draft is read', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/handover?lang=sr&theme=light#step-2');
  await page.getByTestId('draft-A1').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  const bar = page.locator('.sticky-action[data-sticky="on"]');
  await expect(bar).toHaveCount(1);
  await expect(bar.getByTestId('draft-accept-A1')).toBeVisible();
  const b = await bar.boundingBox();
  // Directly above the bottom bar (Home · Field · Office · Planning).
  const barTop = (await page.getByTestId('bottombar').boundingBox())!.y;
  expect(Math.round(b!.y + b!.height)).toBe(Math.round(barTop));
  await bar.getByTestId('draft-accept-A1').click();
  await expect(page.getByTestId('kpi-drafts')).toHaveText('1/1');
  await expect(page.locator('.audit li')).toHaveCount(1);
  await expectNoHorizontalScroll(page);

  // Desktop: inline as before.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.sticky-action[data-sticky="on"]')).toHaveCount(0);
  expect(errors, 'console errors').toEqual([]);
});
