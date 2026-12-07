import { expect, test } from '@playwright/test';

test.describe('motion', () => {
  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    for (const route of ['', 'styleguide/', 'work/']) {
      test(`/${route}: every reveal is visible without animation`, async ({ page }) => {
        await page.goto(route);
        await expect(page.locator('html')).not.toHaveClass(/js-motion/);
        const hidden = await page.evaluate(() =>
          Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
            .filter((el) => el.getClientRects().length > 0)
            .filter((el) => Number(getComputedStyle(el).opacity) < 1 || getComputedStyle(el).visibility === 'hidden')
            .map((el) => el.dataset.reveal),
        );
        expect(hidden).toEqual([]);
      });
    }

    test('counters show their final value', async ({ page }) => {
      await page.goto('styleguide/');
      await expect(page.locator('[data-count="2026"]')).toHaveText('2026');
    });
  });

  test.describe('full motion', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('motion runtime initialises and reveals content on scroll', async ({ page }) => {
      await page.goto('styleguide/');
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'ready');
      const fade = page.locator('#sg-motion [data-reveal="fade"]');
      await fade.scrollIntoViewIfNeeded();
      await expect(fade).toHaveCSS('opacity', '1', { timeout: 5000 });
    });

    test('failsafe shows content when the motion chunk never loads', async ({ page }) => {
      await page.route(/motion\.[\w-]+\.js$/, (r) => r.abort());
      await page.goto('');
      await expect(page.locator('html')).not.toHaveClass(/js-motion/, { timeout: 6000 });
      await expect(page.locator('h1')).toHaveCSS('opacity', '1');
    });
  });
});
