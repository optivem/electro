import { expect, test, type Page } from '@playwright/test';

// One entry per screen: "/" plus every slug in src/registry/modules.ts (the slug is the URL).

const routes: { path: string; sr: string; de: string }[] = [
  { path: '/', sr: 'Почетна', de: 'Start' },
  { path: '/report', sr: 'Дневни извештај', de: 'Bautagebuch' },
  { path: '/hours', sr: 'Сати и наплата', de: 'Stunden und Abrechnung' },
  { path: '/tests', sr: 'Мерења и записник', de: 'Messungen und Prüfprotokoll' },
  { path: '/defects', sr: 'Недостаци', de: 'Mängel' },
  { path: '/papers', sr: 'Папири радника', de: 'Arbeiterunterlagen' },
  { path: '/automation-map', sr: 'Мапа аутоматизације', de: 'Automatisierungskarte' },
  { path: '/roles', sr: 'Улоге', de: 'Rollen' },
];

const widths = [360, 1280] as const;
const themes = ['light', 'dark'] as const;
const langs = ['sr', 'de'] as const;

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
  const sidebar = page.locator('.sidebar');
  await sidebar.getByTestId('lang-de').click();
  await expect(page.locator('h1')).toHaveText('Stunden und Abrechnung');
  await sidebar.getByTestId('theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/hours');
  await expect(page.locator('h1')).toHaveText('Stunden und Abrechnung');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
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
