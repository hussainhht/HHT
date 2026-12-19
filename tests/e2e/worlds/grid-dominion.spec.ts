import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/grid-dominion/';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => {
    if (/ViewTransition opt-in disabled/i.test(e.message)) return;
    errors.push(e.message);
  });
  return errors;
}

test.describe('GridDominion project page', () => {
  test('leads with gameplay, Rust/port identity, verified tests, and no sheet numbering', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: /GridDominion/i })).toBeVisible();
    await expect(page.getByText('Rust · BFS Bot')).toBeVisible();
    await expect(page.locator('.chip--port').first()).toBeVisible();
    await expect(
      page.locator('main a[href="https://github.com/hussainhht/GridDominion"]').first(),
    ).toBeVisible();

    const text = await page.locator('main').innerText();
    expect(text).toMatch(/92 Rust tests/);
    expect(text).not.toMatch(/\bGD-\d\d\b/);
    expect(text).not.toMatch(/Tier 1 · Flagship/i);
    expect(errors).toEqual([]);
  });

  test('supports Match Lab keyboard stepping, candidate inspection, algorithm panels, and SDL2 enlargement', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const gallery = page.getByTestId('grid-dominion-gallery');
    const heroImg = gallery.locator('img[alt*="SDL2 replay viewer"]');
    await expect(heroImg).toBeVisible();
    expect(await heroImg.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

    const enlargeLink = gallery.getByRole('link', { name: /Enlarge screenshot/ });
    await enlargeLink.click();
    const dialog = gallery.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('SDL2 replay viewer.');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(enlargeLink).toBeFocused();

    const lab = page.locator('[data-gd-lab]');
    await lab.scrollIntoViewIfNeeded();
    const canvas = lab.locator('[data-gd-canvas]');
    await expect(canvas).toBeVisible();

    const turnCounter = lab.locator('[data-gd-turn-counter]');
    await expect(turnCounter).toContainText(/^000 \/ \d{3}$/);

    await canvas.focus();
    await page.keyboard.press('ArrowRight');
    await expect(turnCounter).toContainText(/^001 \/ \d{3}$/);

    await page.keyboard.press('ArrowLeft');
    await expect(turnCounter).toContainText(/^000 \/ \d{3}$/);

    const firstCand = lab.locator('.gd-cand-btn').first();
    await expect(firstCand).toBeVisible();
    await firstCand.focus();
    await expect(lab.locator('[data-gd-inspect="rank"]')).toContainText('#1');

    await expect(page.locator('.gd-algo-card')).toHaveCount(4);
    expect(errors).toEqual([]);
  });

  test('passes axe accessibility checks with zero serious or critical violations', async ({ page }) => {
    await page.goto(ROUTE, { waitUntil: 'networkidle' });
    const results = await new AxeBuilder({ page }).include('main').analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });

  for (const vp of [
    { name: 'mobile', width: 390, height: 844 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1440, height: 900 },
  ]) {
    test(`has zero horizontal overflow at ${vp.name} (${vp.width}px)`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(ROUTE, { waitUntil: 'networkidle' });

      if (vp.width === 390) {
        const lab = page.locator('[data-gd-lab]');
        await lab.scrollIntoViewIfNeeded();
        const turnCounter = lab.locator('[data-gd-turn-counter]');
        await expect(turnCounter).toContainText(/^000 \/ \d{3}$/);
        await lab.locator('[data-gd-next]').click();
        await expect(turnCounter).toContainText(/^001 \/ \d{3}$/);
      }

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `Horizontal overflow at ${vp.width}px`).toBeLessThanOrEqual(0);
    });
  }

  test('remains readable with JavaScript disabled', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      ...(baseURL ? { baseURL } : {}),
    });
    const page = await context.newPage();
    await page.goto(ROUTE);
    await expect(page.getByRole('heading', { level: 1, name: /GridDominion/i })).toBeVisible();
    await expect(page.locator('.gd-algo-card')).toHaveCount(4);
    await expect(page.locator('img[alt*="SDL2 replay viewer"]')).toBeVisible();
    await context.close();
  });
});
