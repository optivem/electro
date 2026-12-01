import { expect, test, type Page } from '@playwright/test';

// One entry per screen: "/" plus every slug in src/registry/modules.ts (the slug is the URL).

const routes: { path: string; en: string; de: string; sr: string }[] = [
  { path: '/', en: 'Home', sr: 'Почетна', de: 'Start' },
  { path: '/report', en: 'Daily report', sr: 'Дневни извештај', de: 'Bautagebuch' },
  { path: '/hours', en: 'Hours and billing', sr: 'Сати и наплата', de: 'Stunden und Abrechnung' },
  { path: '/tests', en: 'Measurements and test report', sr: 'Мерења и записник', de: 'Messungen und Prüfprotokoll' },
  { path: '/defects', en: 'Defects', sr: 'Недостаци', de: 'Mängel' },
  { path: '/papers', en: 'Worker papers', sr: 'Папири радника', de: 'Arbeiterunterlagen' },
  { path: '/automation-map', en: 'Automation map', sr: 'Мапа аутоматизације', de: 'Automatisierungskarte' },
  { path: '/roles', en: 'Roles', sr: 'Улоге', de: 'Rollen' },
  { path: '/progress', en: 'Progress vs plan', sr: 'Напредак према плану', de: 'Fortschritt gegen Plan' },
  { path: '/flow', en: 'Workflow', sr: 'Ток рада', de: 'Arbeitsablauf' },
];

const widths = [360, 1280] as const;
const themes = ['light', 'dark'] as const;
const langs = ['en', 'de', 'sr'] as const;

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

for (const width of widths) {
  for (const theme of themes) {
    for (const lang of langs) {
      for (const route of routes) {
        test(`${route.path} @${width}px ${theme} ${lang}`, async ({ page }) => {
          const errors = collectErrors(page);
          await page.setViewportSize({ width, height: 800 });
          await page.goto(`${route.path}?lang=${lang}&theme=${theme}`);

          await expect(page.locator('h1')).toHaveText(route[lang]);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          await expect(page).toHaveTitle(new RegExp(route[lang]));

          if (width < 900) {
            await expect(page.getByTestId('menu-button')).toBeVisible();
            await expect(page.locator('.sidebar')).toBeHidden();
          } else {
            await expect(page.locator('.sidebar')).toBeVisible();
            await expect(page.getByTestId('menu-button')).toBeHidden();
          }

          await expectNoHorizontalScroll(page);
          expect(errors, 'console errors').toEqual([]);
        });
      }
    }
  }
}

test('phone drawer opens, navigates and closes', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?lang=sr&theme=light');
  await page.getByTestId('menu-button').click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('Терен')).toBeVisible();
  await expect(drawer.getByText('Канцеларија')).toBeVisible();
  await expect(drawer.getByText('Планирање')).toBeVisible();
  // #33: every drawer link has a decorative line icon next to its text.
  await expect(drawer.locator('.nav-link')).toHaveCount(16);
  await expect(drawer.locator('.nav-link svg[aria-hidden="true"]')).toHaveCount(16);
  await expectNoHorizontalScroll(page);
  await drawer.getByRole('link', { name: 'Недостаци' }).click();
  await expect(page).toHaveURL(/\/defects$/);
  await expect(drawer).toBeHidden();
  await expect(page.locator('h1')).toHaveText('Недостаци');
  expect(errors).toEqual([]);
});

test('language and theme toggles persist across reloads', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/hours?lang=sr&theme=light');
  const sidebar = page.getByTestId('deskbar');
  await sidebar.getByTestId('lang-de').click();
  await expect(page.locator('h1')).toHaveText('Stunden und Abrechnung');
  await sidebar.getByTestId('theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/hours');
  await expect(page.locator('h1')).toHaveText('Stunden und Abrechnung');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('English by default; the switcher shows EN, DE, SR in that order', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/hours');
  await expect(page.locator('h1')).toHaveText('Hours and billing');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('[data-testid="deskbar"] .segmented button')).toHaveText(['EN', 'DE', 'SR']);
  await page.getByTestId('deskbar').getByTestId('lang-sr').click();
  await expect(page.locator('h1')).toHaveText('Сати и наплата');
});

test('?language= is an alias of ?lang=', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/defects?language=de&theme=light');
  await expect(page.locator('h1')).toHaveText('Mängel');
  await page.goto('/defects?language=sr');
  await expect(page.locator('h1')).toHaveText('Недостаци');
  await page.goto('/defects?language=en');
  await expect(page.locator('h1')).toHaveText('Defects');
});

test('interactive elements are at least 44px tall on phones', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?lang=sr&theme=light');
  await page.getByTestId('menu-button').click();
  const sizes = await page
    .locator('.topbar button, .drawer a, .drawer button')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(sizes.length).toBeGreaterThan(0);
  for (const h of sizes) expect(h).toBeGreaterThanOrEqual(44);
});

test('light theme by default, even when the OS prefers dark', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await context.close();
});

test('/report: accepting a task logs the decision; the report without a blocker has no obstruction notice', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/report?lang=sr&theme=light#step-4');
  const tasks = page.getByTestId('tasks');
  await expect(tasks.locator('[data-kind="obstruction"]')).toHaveCount(1);
  const order = page.getByTestId('task-DR-P2-1127-T1');
  await order.getByRole('button', { name: 'Направи задатак' }).click();
  await expect(order.locator('.tag')).toHaveText('Задатак направљен');
  const log = page.locator('.audit li');
  await expect(log).toHaveCount(1);
  await expect(log.first()).toContainText('Задатак направљен');
  await expect(log.first()).toContainText('Уводнице M25');
  await expectNoHorizontalScroll(page);

  await page.getByTestId('pick-P3').click();
  await expect(tasks.locator('article')).toHaveCount(1);
  await expect(tasks.locator('[data-kind="obstruction"]')).toHaveCount(0);
  await expect(tasks).not.toContainText('Behinderungsanzeige');

  // The decision survives a reload (saved through the mock API).
  await page.reload();
  await expect(page.locator('.audit li')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('/report: nothing is sent before the foreman confirms', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/report?lang=de&theme=dark#step-3');
  await expect(page.getByTestId('diary-status')).toContainText('Nichts wurde an den Kunden gesendet');
  await page.goto('/report?lang=de&theme=dark#step-1');
  await page.getByTestId('phone').getByRole('button', { name: 'Bestätigen und senden' }).click();
  await expect(page.getByTestId('phone').locator('.tag')).toHaveText('Bestätigt, an die Bauleitung gesendet');
  await page.getByRole('button', { name: /Bautagebuch/ }).first().click();
  await expect(page.getByTestId('diary-status')).toContainText('an die deutsche Bauleitung');
});

test('icons in the sidebar and on the home tiles; skeleton while loading; motion off under reduced motion', async ({ page }) => {
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  // #39: hold the API answer back so the skeleton shows (the demo API runs in a service worker, so hold fetch in the page).
  await page.addInitScript(() => {
    const w = window as unknown as { __release: () => void; fetch: typeof fetch };
    const gate = new Promise<void>((r) => { w.__release = r; });
    const orig = w.fetch.bind(window);
    w.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/home')) await gate;
      return orig(input, init);
    };
  });
  await page.goto('/?lang=en&theme=light');
  await expect(page.getByTestId('skeleton')).toBeVisible();
  await expect(page.getByTestId('skeleton')).toHaveAttribute('aria-busy', 'true');
  await page.evaluate(() => (window as unknown as { __release: () => void }).__release());
  await expect(page.locator('h1')).toHaveText('Home');
  await expect(page.getByTestId('skeleton')).toHaveCount(0);
  // #33: sidebar links and home tiles carry the module icon, hidden from screen readers.
  await expect(page.locator('.sidebar .nav-link svg[aria-hidden="true"]')).toHaveCount(16);
  await expect(page.locator('[data-module] .hm-ico svg')).toHaveCount(15);
  await expect(page.locator('.tile-group h2 svg[aria-hidden="true"]')).toHaveCount(3);
  // #39: under prefers-reduced-motion the transitions are off.
  const dur = await page.locator('.btn, .tile').first().evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(parseFloat(dur)).toBeLessThan(0.001);
  expect(errors).toEqual([]);
});
