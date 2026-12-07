import { expect, test } from '@playwright/test';

test.describe('HHT.js world', () => {
  test('loads without console errors, runs Framework Lab via keyboard, and logs moved ops', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('work/hht-js/');
    await expect(page.getByRole('heading', { level: 1, name: /HHT\.js/i })).toBeVisible();
    await expect(page.getByText(/Runs the real HHT\.js source/i).first()).toBeVisible();

    const lab = page.locator('[data-hj-lab]');
    await lab.scrollIntoViewIfNeeded();

    // Wait for vendored HHT.js mount to replace static fallback with live inputs
    await expect(lab.locator('[data-hj-row-input]').first()).toBeVisible();

    const shuffleBtn = lab.locator('[data-hj-shuffle]');
    await shuffleBtn.focus();
    await page.keyboard.press('Enter');

    const movedStat = lab.locator('[data-hj-stat="moved"]');
    await expect(movedStat).not.toHaveText('0');
    await expect(lab.locator('[data-hj-stat="updated"]')).toHaveText('0');
    await expect(lab.locator('[data-hj-op-log]')).toContainText(/moved/i);

    // Add item logs inserted, remove logs removed
    const addBtn = lab.locator('[data-hj-add]');
    await addBtn.focus();
    await page.keyboard.press('Enter');
    await expect(lab.locator('[data-hj-stat="inserted"]')).not.toHaveText('0');

    const removeBtn = lab.locator('[data-hj-remove-last]');
    await removeBtn.focus();
    await page.keyboard.press('Enter');
    await expect(lab.locator('[data-hj-stat="removed"]')).not.toHaveText('0');

    // Focus retention demo in keyed mode
    await lab.locator('[data-hj-focus-demo]').click();
    await expect(lab.locator('[data-hj-focus-banner]')).toContainText(/DOM #/i);

    // Toggle unkeyed mode updates badge and logs in-place updates on reverse
    await lab.locator('[data-hj-keyed-toggle]').click();
    await expect(lab.locator('[data-hj-mode-badge]')).toContainText('UNKEYED');
    await lab.locator('[data-hj-reverse]').click();
    await expect(lab.locator('[data-hj-stat="updated"]')).not.toHaveText('0');

    // API snippet tab switch works
    const apiPanel = page.locator('[data-hj-api]');
    await apiPanel.locator('[data-hj-api-tab="createRouter"]').click();
    await expect(apiPanel.locator('[data-hj-api-symbol]')).toContainText('createRouter()');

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
    await page.goto('work/hht-js/');

    const lab = page.locator('[data-hj-lab]');
    await lab.scrollIntoViewIfNeeded();
    await expect(lab.locator('[data-hj-row-input]').first()).toBeVisible();

    await lab.locator('[data-hj-shuffle]').focus();
    await page.keyboard.press('Enter');
    await expect(lab.locator('[data-hj-stat="moved"]')).not.toHaveText('0');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
