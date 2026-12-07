import { expect, test } from '@playwright/test';

test.describe('Tetris Optimizer world', () => {
  test('loads without console errors, steps by keyboard, validates inline, and caps hardexample', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('work/tetris-optimizer/');
    await expect(page.getByRole('heading', { level: 1, name: /Tetris Optimizer/i })).toBeVisible();

    const vis = page.locator('[data-to-vis]');
    await vis.scrollIntoViewIfNeeded();

    const badge = vis.locator('[data-to-badge]');
    const triesStat = vis.locator('[data-to-stat="tries"]');
    await expect(badge).toContainText('STEP 0');
    await expect(triesStat).toHaveText('0');

    // Step forward via keyboard ArrowRight on stage
    const stage = vis.locator('[data-to-stage]');
    await stage.focus();
    await page.keyboard.press('ArrowRight');
    await expect(badge).toContainText('STEP 1');
    await page.keyboard.press('ArrowRight');
    await expect(badge).toContainText('STEP 2');
    await expect(triesStat).toHaveText('1');

    // Inline validation error on bad character
    const textarea = vis.locator('[data-to-input]');
    await textarea.fill('...#\n...#\n...X\n...#');
    await expect(vis.locator('[data-to-error]')).toBeVisible();
    await expect(vis.locator('[data-to-error-msg]')).toContainText("only '.' and '#' allowed");

    // Cap hardexample at 250 steps
    await vis.locator('[data-to-cap]').selectOption('250');
    await vis.locator('[data-to-fixture]').selectOption('hardexample');
    await vis.locator('[data-to-speed]').selectOption('100');
    await vis.locator('[data-to-run]').click();
    await expect(badge).toContainText('STOPPED AT 250 STEPS', { timeout: 10_000 });
    await expect(vis.locator('[data-to-stop-banner]')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('respects reduced motion and has no horizontal overflow at 390px', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('work/tetris-optimizer/');

    const vis = page.locator('[data-to-vis]');
    await vis.scrollIntoViewIfNeeded();

    await vis.locator('[data-to-fixture]').selectOption('valid01');
    await vis.locator('[data-to-run]').click();
    await expect(vis.locator('[data-to-badge]')).toContainText('SOLVED · 4×4');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
