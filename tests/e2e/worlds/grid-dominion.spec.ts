import { expect, test } from '@playwright/test';

test.describe('GridDominion world', () => {
  test('loads without console errors, supports keyboard stepping and candidate inspection', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('work/grid-dominion/');
    await expect(page.getByRole('heading', { level: 1, name: /GridDominion/i })).toBeVisible();

    const lab = page.locator('[data-gd-lab]');
    await lab.scrollIntoViewIfNeeded();

    const canvas = lab.locator('[data-gd-canvas]');
    await expect(canvas).toBeVisible();

    const turnCounter = lab.locator('[data-gd-turn-counter]');
    await expect(turnCounter).toContainText(/^000 \/ \d{3}$/);

    // Step forward via keyboard ArrowRight
    await canvas.focus();
    await page.keyboard.press('ArrowRight');
    await expect(turnCounter).toContainText(/^001 \/ \d{3}$/);

    // Step back via ArrowLeft
    await page.keyboard.press('ArrowLeft');
    await expect(turnCounter).toContainText(/^000 \/ \d{3}$/);

    // Focus a candidate in the accessible top-10 list and confirm readout updates
    const firstCand = lab.locator('.gd-cand-btn').first();
    await expect(firstCand).toBeVisible();
    await firstCand.focus();
    await expect(lab.locator('[data-gd-inspect="rank"]')).toContainText('#1');

    // SDL2 screenshot and 4 algorithm panels render
    await expect(page.locator('.gd-algo-card')).toHaveCount(4);
    await expect(page.locator('img[alt*="SDL2 replay viewer"]')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('respects reduced motion and remains interactive without horizontal overflow at 390px', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('work/grid-dominion/');

    const lab = page.locator('[data-gd-lab]');
    await lab.scrollIntoViewIfNeeded();

    const turnCounter = lab.locator('[data-gd-turn-counter]');
    await expect(turnCounter).toContainText(/^000 \/ \d{3}$/);
    await lab.locator('[data-gd-next]').click();
    await expect(turnCounter).toContainText(/^001 \/ \d{3}$/);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
