import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/the-other-me/';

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

test.describe('The Other Me project page', () => {
  test('leads with dual-timeline gameplay, team and AI attribution, and no sheet numbering', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: /The Other Me/i })).toBeVisible();
    await expect(page.getByText(/Bader Alafoo/i).first()).toBeVisible();
    await expect(page.locator('.chip--ai', { hasText: /AI-assisted/i }).first()).toBeVisible();
    await expect(
      page.locator('main a[href="https://github.com/hussainhht/Past-Future"]').first(),
    ).toBeVisible();

    const text = await page.locator('main').innerText();
    expect(text).toMatch(/31 years/i);
    expect(text).toMatch(/Claude contributed dialogue/);
    expect(text).not.toMatch(/\bOM-\d\d\b/);
    expect(errors).toEqual([]);
  });

  test('moves the time seam via keyboard and presets, and updates the causality diagram', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const seam = page.locator('[data-om-seam]');
    await seam.scrollIntoViewIfNeeded();

    const handle = seam.locator('[data-om-handle]');
    await expect(handle).toHaveAttribute('role', 'slider');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 60% · Future 40%');

    const initialAccent = (await seam.locator('[data-om-blend="accent"]').textContent())?.trim();

    await handle.focus();
    await page.keyboard.press('ArrowRight');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 65% · Future 35%');

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 55% · Future 45%');

    await page.keyboard.press('Home');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 0% · Future 100%');
    await expect(seam.locator('[data-om-blend="accent"]')).toHaveText('#86C9D1');

    await page.keyboard.press('End');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 100% · Future 0%');
    await expect(seam.locator('[data-om-blend="accent"]')).toHaveText('#E4BF7F');
    expect(initialAccent).not.toBe('#E4BF7F');

    await seam.locator('[data-om-preset="50"]').click();
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 50% · Future 50%');

    const causality = page.locator('[data-om-causality]');
    await causality.scrollIntoViewIfNeeded();
    const secondLink = causality.locator('[data-om-tab="frequency-lock"]');
    await secondLink.focus();
    await page.keyboard.press('Enter');
    await expect(causality.locator('[data-om-c-title]')).toContainText('L1-B — 67 MHz / 70% waveform lock');

    expect(errors).toEqual([]);
  });

  test('renders every prototype screenshot and enlarges them in a dialog', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const gallery = page.getByTestId('the-other-me-gallery');
    await gallery.scrollIntoViewIfNeeded();
    const thumbs = gallery.locator('.om-shot img');
    await expect(thumbs).toHaveCount(4);
    for (const img of await thumbs.all()) {
      await expect(img).toBeVisible();
      expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }

    const links = gallery.getByRole('link', { name: /Enlarge screenshot/ });
    await links.first().click();
    const dialog = gallery.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('1 / 4');
    await dialog.getByRole('button', { name: 'Next screenshot' }).click();
    await expect(dialog).toContainText('2 / 4');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(links.nth(1)).toBeFocused();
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
        const seam = page.locator('[data-om-seam]');
        await seam.scrollIntoViewIfNeeded();
        const handle = seam.locator('[data-om-handle]');
        await handle.focus();
        await page.keyboard.press('ArrowLeft');
        await expect(handle).toHaveAttribute('aria-valuetext', 'Past 55% · Future 45%');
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
    await expect(page.getByRole('heading', { level: 1, name: /The Other Me/i })).toBeVisible();
    await expect(page.locator('[data-om-causality]')).toBeVisible();
    await expect(page.getByTestId('the-other-me-gallery').locator('.om-shot img')).toHaveCount(4);
    await context.close();
  });
});
