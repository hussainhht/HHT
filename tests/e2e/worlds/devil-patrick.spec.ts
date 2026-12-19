import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/devil-patrick/';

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

test.describe('Devil Patrick project page', () => {
  test('leads with gameplay, AI disclosure, and verified links without sheet numbering', async ({ page }) => {
    const errors = collectErrors(page);
    const response = await page.goto(ROUTE, { waitUntil: 'networkidle' });
    expect(response?.ok()).toBe(true);

    await expect(page.getByRole('heading', { name: 'Devil Patrick', level: 1 })).toBeVisible();
    await expect(page.locator('.chip--ai').first()).toBeVisible();
    await expect(page.getByRole('link', { name: /play the game/i }).first()).toHaveAttribute(
      'href',
      'https://hussainhht.itch.io/devil-patrick',
    );
    await expect(
      page.locator('main a[href="https://github.com/hussainhht/Devil-Patrick"]').first(),
    ).toBeVisible();
    await expect(
      page.locator('main a[href="https://hussainhht.github.io/Devil-Patrick/research/"]').first(),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /next: griddominion/i })).toBeVisible();

    const text = await page.locator('main').innerText();
    expect(text).toMatch(/26 of 35/);
    expect(text).toMatch(/AI-generated/i);
    expect(text).not.toMatch(/\bDP-\d\d\b/);
    expect(errors).toEqual([]);
  });

  test('scrubs the experiment timeline with keyboard, announces milestones, and updates bug counts', async ({
    page,
  }) => {
    await page.goto(ROUTE, { waitUntil: 'networkidle' });
    const slider = page.getByRole('slider', { name: 'Experiment elapsed time' });
    const timeline = page.locator('dp-experiment');
    await expect(slider).toBeVisible();
    await expect(slider).toHaveAttribute('aria-valuetext', '0:00:00, Experiment start');

    await slider.press('ArrowRight');
    await expect(timeline.locator('[data-live]')).toHaveText('0:01:00, Experiment start');
    await slider.press('ArrowLeft');
    await expect(slider).toHaveAttribute('aria-valuetext', '0:00:00, Experiment start');

    await timeline.getByRole('button', { name: /0:55 first playable/i }).click();
    await expect(slider).toHaveAttribute('aria-valuetext', '0:55:00, First playable');
    await expect(timeline.locator('[data-bug-total]')).toHaveText('8');

    await slider.press('End');
    await expect(timeline.locator('[data-live]')).toHaveText('5:12:00, Close-out');
    await expect(timeline.locator('[data-bug-total]')).toHaveText('35');
    await expect(timeline.locator('[data-count-for="different"]')).toHaveText('26');

    await slider.press('Home');
    await expect(timeline.locator('[data-bug-total]')).toHaveText('0');
  });

  test('offers timeline playback on demand and pauses when reduced motion is enabled', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(ROUTE, { waitUntil: 'networkidle' });
    const timeline = page.locator('dp-experiment');
    await expect(timeline.locator('[data-clock]')).toHaveText('0:00:00');
    await timeline.getByRole('button', { name: 'Play timeline' }).click();
    await expect(timeline.getByRole('button', { name: 'Pause timeline' })).toBeVisible();
    await expect(timeline.locator('[data-clock]')).not.toHaveText('0:00:00');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(timeline.locator('[data-play]')).toBeHidden();
    const slider = page.getByRole('slider', { name: 'Experiment elapsed time' });
    await slider.press('Home');
    await expect(timeline.locator('[data-clock]')).toHaveText('0:00:00');
  });

  test('renders every screenshot and enlarges them in a keyboard-accessible dialog', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const gallery = page.getByTestId('devil-patrick-gallery');
    await gallery.scrollIntoViewIfNeeded();
    const thumbs = gallery.locator('.dp-shot img');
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
    await page.keyboard.press('ArrowLeft');
    await expect(dialog).toContainText('1 / 4');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(links.first()).toBeFocused();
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
        const timeline = page.locator('dp-experiment');
        await expect(timeline.getByRole('button', { name: 'Play timeline' })).toHaveCount(0);
        await timeline.getByRole('button', { name: /3:31 independent audit/i }).click();
        await expect(timeline.locator('[data-clock]')).toHaveText('3:31:00');
        await timeline.getByText('Recorded tasks').click();
        await expect(
          timeline.getByRole('listitem').filter({ hasText: 'Review attempt stopped by provider balance' }),
        ).toBeVisible();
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
    const timeline = page.locator('dp-experiment');
    await expect(timeline.getByRole('slider')).toHaveCount(0);
    await expect(
      timeline.locator('[data-static-milestone]').filter({ hasText: 'Accepted build' }),
    ).toBeVisible();
    await timeline.getByText('Recorded tasks').click();
    await expect(
      timeline.getByRole('listitem').filter({ hasText: 'Audit the final candidate' }),
    ).toBeVisible();
    await expect(page.getByTestId('devil-patrick-gallery').locator('.dp-shot img')).toHaveCount(4);
    await context.close();
  });
});
