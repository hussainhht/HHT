import { expect, test } from '@playwright/test';

const route = 'work/lem-in-3d/';

test.describe('Lem-in 3D world', () => {
  test('loads, steps, changes presets and plays to completion without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1, name: 'Lem-in 3D' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open WebAssembly playground/ })).toHaveAttribute(
      'href', 'https://hussainhht.github.io/3d-lim-in-solver/',
    );

    const turn = page.locator('[data-lm-turn]');
    const paths = page.locator('[data-lm-routes] li');
    const map = page.getByRole('combobox', { name: 'Map' });
    await expect(map).toBeEnabled();
    await expect(turn).toHaveText('0 of 8');
    await expect(paths).toHaveCount(3);

    await map.selectOption('example00');
    await expect(page.getByRole('img', { name: 'Single corridor colony graph' })).toBeVisible();
    await expect(paths).toHaveCount(1);
    await expect(paths).toContainText('3 tunnels · 4 ants');
    await page.getByRole('button', { name: 'Step forward' }).click();
    await expect(turn).toHaveText('1 of 6');
    await expect(page.locator('.lm-tunnel[data-active]')).toHaveCount(1);
    await expect(page.locator('.lm-ant')).toHaveCount(1);

    await page.getByRole('combobox', { name: 'Speed' }).selectOption('2');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(turn).toHaveText('6 of 6');
    await expect(page.locator('[data-lm-arrived]')).toHaveText('4 of 4');
    await expect(page.locator('[data-lm-summary]')).toContainText('4 of 4 ants at end');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(turn).toHaveText('0 of 6');
    await expect(page.locator('[data-lm-arrived]')).toHaveText('0 of 4');
    expect(errors).toEqual([]);
  });

  test('responds to keyboard controls with instant steps and no overflow at 390 px', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route);

    await expect(page.getByRole('combobox', { name: 'Map' })).toBeEnabled();
    const next = page.getByRole('button', { name: 'Step forward' });
    await next.focus();
    await expect(next).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-lm-turn]')).toHaveText('1 of 8');
    const stage = page.getByRole('img', { name: 'Grand grid colony graph' });
    expect(await stage.evaluate((graph) => graph.getAnimations({ subtree: true }).length)).toBe(0);

    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Step back' })).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('[data-lm-turn]')).toHaveText('0 of 8');
    await expect(page.getByRole('button', { name: 'Step back' })).toBeDisabled();

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test('shows the default map and its routes with JavaScript disabled', async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
    try {
      await page.goto(route);
      await expect(page.getByRole('img', { name: 'Grand grid colony graph' })).toBeVisible();
      await expect(page.locator('[data-lm-routes] li')).toHaveCount(3);
      await expect(page.getByText(/Enable JavaScript to replay/)).toBeVisible();
    } finally {
      await page.close();
    }
  });
});
