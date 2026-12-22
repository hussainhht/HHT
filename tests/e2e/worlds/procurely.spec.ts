import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/procurely/';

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

test.describe('Procurely project page', () => {
  test('introduces the project honestly and links the repository, docs and evaluation', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: 'Procurely' })).toBeVisible();
    const repo = 'https://github.com/hussainhht/Procurely';
    for (const href of [repo, `${repo}/blob/main/docs/setup.md`, `${repo}/blob/main/docs/evaluation.md`]) {
      await expect(page.locator(`main a[href="${href}"]`).first()).toBeVisible();
    }

    const text = await page.locator('main').innerText();
    expect(text).toMatch(/not an official Penny Software product/i);
    expect(text).toMatch(/only 5 of the 20/i);
    expect(text).not.toMatch(/PR-\d\d/);
    expect(errors).toEqual([]);
  });

  test('Watch Demo scrolls to the player, which plays and seeks', async ({ page }) => {
    await page.goto(ROUTE, { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Watch Demo' }).click();

    const video = page.locator('#pr-demo-video video');
    await expect(video).toBeInViewport({ ratio: 0.9 });
    const box = (await video.boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(16 / 9, 1);

    const before = await video.evaluate((v: HTMLVideoElement) => ({
      paused: v.paused,
      autoplay: v.autoplay,
      controls: v.controls,
      poster: v.poster,
    }));
    expect(before).toMatchObject({ paused: true, autoplay: false, controls: true });
    expect((await page.request.get(before.poster)).status()).toBe(200);

    // Playwright's bundled Chromium has no H.264 decoder; real playback needs Chrome or Edge.
    const h264 = await video.evaluate(
      (v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="avc1.640028"') !== '',
    );
    test.skip(!h264, 'browser build cannot decode H.264');

    const played = await video.evaluate(async (v: HTMLVideoElement) => {
      v.muted = true;
      await v.play();
      await new Promise((r) => setTimeout(r, 1500));
      const t = v.currentTime;
      v.currentTime = 200;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
      return { t, seeked: v.currentTime, width: v.videoWidth, duration: v.duration };
    });
    expect(played.t).toBeGreaterThan(0.5);
    expect(played.seeked).toBeGreaterThanOrEqual(200);
    expect(played.width).toBe(1920);
    expect(played.duration).toBeCloseTo(390, 0);
  });

  test('featured card on homepage navigates to /work/procurely/ and links GitHub', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('', { waitUntil: 'networkidle' });

    const card = page.getByRole('article', { name: 'Procurely' });
    await expect(card).toBeVisible();
    await expect(card).toContainText('346,018 California purchase order records into validated MongoDB queries');
    await expect(card.locator('a[href="https://github.com/hussainhht/Procurely"]')).toBeVisible();

    const viewLink = card.getByRole('link', { name: /View Project for Procurely/i });
    await Promise.all([page.waitForURL(/\/work\/procurely\/?$/), viewLink.click()]);
    await expect(page.getByRole('heading', { level: 1, name: 'Procurely' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('architecture lists the request path in order', async ({ page }) => {
    await page.goto(ROUTE);
    const steps = page.getByTestId('procurely-architecture').getByRole('heading', { level: 3 });
    await expect(steps).toHaveText([
      'User interface',
      'Backend',
      'Workflow',
      'Planning',
      'Plan validation',
      'Query compiler',
      'Database',
      'Results and evidence',
    ]);
  });

  test('every screenshot renders, stays rendered, and enlarges', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const gallery = page.getByTestId('procurely-gallery');
    await gallery.scrollIntoViewIfNeeded();
    const thumbs = gallery.locator('.pr-shot img');
    await page.waitForTimeout(2500); // the old gallery emptied itself when hydration failed
    await expect(thumbs).toHaveCount(5);
    for (const img of await thumbs.all()) {
      await expect(img).toBeVisible();
      expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }

    const links = gallery.getByRole('link', { name: /Enlarge screenshot/ });
    await links.first().click();
    const dialog = gallery.getByRole('dialog');
    for (let n = 1; n <= 5; n++) {
      await expect(dialog).toContainText(`${n} / 5`);
      await expect
        .poll(() => dialog.locator('img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth))
        .toBeGreaterThanOrEqual(1440);
      if (n < 5) await dialog.getByRole('button', { name: 'Next screenshot' }).click();
    }
    await page.keyboard.press('ArrowLeft');
    await expect(dialog).toContainText('4 / 5');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(links.nth(3)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('supports both dark and light themes with zero serious axe accessibility violations', async ({ page }) => {
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    // Default dark theme check
    const darkBg = await page.locator('main').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(darkBg).toBe('rgb(16, 23, 33)');
    const darkAxe = await new AxeBuilder({ page }).include('main').analyze();
    expect(darkAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

    // Switch to light theme via root attribute (same mechanism as ThemeToggle)
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'light';
    });
    const lightBg = await page.locator('main').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(lightBg).toBe('rgb(246, 248, 250)');
    const lightAxe = await new AxeBuilder({ page }).include('main').analyze();
    expect(lightAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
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

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `Horizontal overflow at ${vp.width}px`).toBeLessThanOrEqual(0);
    });
  }

  test('remains readable with JavaScript disabled', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, ...(baseURL ? { baseURL } : {}) });
    const page = await context.newPage();
    await page.goto(ROUTE);
    await expect(page.getByRole('heading', { level: 1, name: 'Procurely' })).toBeVisible();
    await expect(page.getByTestId('procurely-architecture')).toBeVisible();
    await expect(page.getByTestId('procurely-gallery').locator('.pr-shot img')).toHaveCount(5);
    await expect(page.locator('#pr-demo-video video')).toBeVisible();
    await context.close();
  });
});
