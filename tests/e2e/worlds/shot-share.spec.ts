import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/shot-share/';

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

test.describe('Shot Share project page', () => {
  test('presents concise case study, exact team attribution, known limits, and links', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: /^shot_share$/i })).toBeVisible();
    await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(12, 10, 9)');

    const repo = 'https://github.com/hussainhht/shot_share';
    await expect(page.locator(`main a[href="${repo}"]`).first()).toBeVisible();

    const text = await page.locator('main').innerText();
    expect(text).toMatch(/I built the schema/i);
    expect(text).toMatch(/Yusef/);
    expect(text).toMatch(/Abdulaziz Hassan/);
    expect(text).toMatch(/CSRF token/i);
    expect(text).toMatch(/unread/i);
    expect(text).not.toMatch(/SS-\d\d/);
    expect(text).not.toMatch(/Sheet \d+/i);

    const steps = page.getByTestId('ss-architecture').getByRole('heading', { level: 3 });
    await expect(steps).toHaveText([
      'Open the site',
      'Open the editor',
      'New post form',
      'Validate the upload',
      'Save the image',
      'Create the post',
    ]);

    expect(errors).toEqual([]);
  });

  test('renders every gallery screenshot and enlarges it in a keyboard-navigable dialog', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const gallery = page.getByTestId('ss-gallery');
    await gallery.scrollIntoViewIfNeeded();
    const thumbs = gallery.locator('.ss-shot img');
    await expect(thumbs).toHaveCount(3);
    for (const img of await thumbs.all()) {
      await expect(img).toBeVisible();
      expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }

    const links = gallery.getByRole('link', { name: /Enlarge screenshot/ });
    await links.first().click();
    const dialog = gallery.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('1 / 3');
    await dialog.getByRole('button', { name: 'Next screenshot' }).click();
    await expect(dialog).toContainText('2 / 3');
    await page.keyboard.press('ArrowLeft');
    await expect(dialog).toContainText('1 / 3');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(links.first()).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('passes axe and avoids horizontal overflow on mobile and desktop', async ({ page }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(ROUTE, { waitUntil: 'networkidle' });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }

    const axe = await new AxeBuilder({ page }).include('main').analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });

  test('remains readable with JavaScript disabled', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, ...(baseURL ? { baseURL } : {}) });
    const page = await context.newPage();
    await page.goto(ROUTE);
    await expect(page.getByRole('heading', { level: 1, name: /^shot_share$/i })).toBeVisible();
    await expect(page.getByTestId('ss-architecture')).toBeVisible();
    await expect(page.getByTestId('ss-gallery').locator('.ss-shot img')).toHaveCount(3);
    await context.close();
  });
});
