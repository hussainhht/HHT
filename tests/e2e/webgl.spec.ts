import { expect, test } from '@playwright/test';

test.describe('lazy 3D kit', () => {
  test('WebGL unavailable → poster fallback, no errors', async ({ page }) => {
    await page.addInitScript(() => {
      const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
      const orig = proto.getContext;
      proto.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
        if (/webgl/i.test(String(args[0]))) return null;
        return orig.apply(this, args);
      };
    });
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    const threeRequests: string[] = [];
    page.on('request', (r) => /demo-scene/.test(r.url()) && threeRequests.push(r.url()));

    await page.goto('styleguide/');
    const scene = page.locator('#sg-scene');
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute('data-scene-state', 'fallback');
    await expect(scene.locator('[data-scene-poster] svg')).toBeVisible();
    await expect(scene.locator('.scene__note')).toBeVisible();
    await expect(scene.locator('canvas')).toHaveCount(0);
    expect(threeRequests, 'Three.js chunk must not load without WebGL').toEqual([]);
    expect(errors).toEqual([]);
  });

  test('Three.js is not requested on the still home page', async ({ page }) => {
    const heavy: string[] = [];
    page.on('request', (r) => /(demo-scene|three|client\.[\w-]+\.js)/.test(r.url()) && heavy.push(r.url()));
    await page.goto('?scene=off');
    await page.mouse.wheel(0, 4000);
    await page.waitForLoadState('networkidle');
    expect(heavy).toEqual([]);
  });

  test('with WebGL the scene loads lazily and never errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('styleguide/');
    const scene = page.locator('#sg-scene');
    await expect(scene).not.toHaveAttribute('data-scene-state', /ready|loading/);
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute('data-scene-state', /ready|fallback/, { timeout: 15000 });
    expect(errors).toEqual([]);
  });
});
