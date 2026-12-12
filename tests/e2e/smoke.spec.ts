import { expect, test } from '@playwright/test';
import { IGNORED_CONSOLE, label, ROUTES } from './routes';

test.describe('smoke', () => {
  test('route inventory is non-trivial', () => {
    expect(ROUTES).toContain('');
    expect(ROUTES).toContain('work/');
    expect(ROUTES.some((r) => r.startsWith('work/') && r !== 'work/')).toBe(true);
  });

  for (const route of ROUTES) {
    test(`${label(route)} renders cleanly`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error' && !IGNORED_CONSOLE.some((re) => re.test(m.text()))) errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

      const res = await page.goto(route, { waitUntil: 'load' });
      expect(res?.status(), 'HTTP status').toBe(200);
      await expect(page).toHaveTitle(/Hussain Ali Hassan/);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('main#main')).toBeVisible();
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{20,}/);
      await page.waitForLoadState('networkidle');
      expect(errors, 'console / page errors').toEqual([]);
    });
  }

  test('unknown URL serves the themed 404', async ({ page }) => {
    const res = await page.goto('this-sheet-does-not-exist/');
    expect(res?.status()).toBe(404);
    await expect(page.locator('h1')).toContainText(/not/i);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });

  test('styleguide is noindex and not linked from the home page', async ({ page }) => {
    await page.goto('styleguide/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await page.goto('');
    await expect(page.locator('a[href*="styleguide"]')).toHaveCount(0);
  });

  test('no phone numbers or private email in rendered pages', async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(route);
      // Wait for the retired Playground page to redirect before inspecting the document.
      if (route === 'playground/') await expect(page).toHaveURL(/\/work\/$/);
      const html = await page.content();
      expect(html, route).not.toMatch(/tel:/i);
      expect(html, route).not.toMatch(/\+973\s?\d/);
      const emails = [...html.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)].map((m) => m[0]);
      for (const e of emails) expect(e, route).toBe('h.anwdry@gmail.com');
    }
  });
});
