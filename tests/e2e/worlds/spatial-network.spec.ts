import { expect, test } from '@playwright/test';

const world = 'work/spatial-network/';

test.use({
  reducedMotion: 'reduce',
  launchOptions: {
    args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
});

test('loads the case study and synchronizes keyboard theme selection across the world', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(world);
  await expect(page.getByRole('heading', { name: 'Spatial Network', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What I built', exact: true })).toBeVisible();
  await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(5, 8, 22)');
  await expect(page.locator('#sn-planet-scene')).toHaveAttribute('data-scene-state', 'ready');
  const hero = page.getByRole('group', { name: 'Hero planet' });
  const themes = page.getByRole('group', { name: 'Planet theme' });
  const earth = hero.getByRole('radio', { name: 'Earth' });
  await expect(earth).toBeChecked();
  await earth.focus();
  await expect(hero.getByRole('radio', { name: 'Mars' })).toBeEnabled();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(hero.getByRole('radio', { name: 'Mars' })).toBeFocused();
  await expect(themes.getByRole('radio', { name: 'Mars' })).toBeChecked();
  const accent = () => page.locator('html').evaluate((root) => getComputedStyle(root).getPropertyValue('--w-accent').trim());
  await expect.poll(accent).toBe('#d8794e');

  await page.reload();
  await expect(hero.getByRole('radio', { name: 'Mars' })).toBeChecked();
  await expect.poll(accent).toBe('#d8794e');
  await expect(page.locator('#sn-planet-scene')).toHaveAttribute('data-scene-state', 'ready');
  expect(errors).toEqual([]);
});

test('applies authorization, commits one response in a race, and removes a member by keyboard', async ({ page }) => {
  await page.goto(world);
  const demo = page.locator('#sn-membership-demo');
  const status = demo.getByRole('status');
  const log = demo.getByLabel('Simulated transaction log', { exact: true });
  await demo.getByRole('button', { name: 'Request to join', exact: true }).press('Enter');
  await expect(demo.locator('[data-sn-node="requested"] rect')).toHaveAttribute('data-sn-active', '');
  await demo.getByRole('button', { name: 'Approve request', exact: true }).press('Enter');
  await expect(status).toContainText('Blocked');
  await expect(status).toContainText('actor_id = creator_id');
  const actor = demo.getByRole('combobox', { name: 'Act as', exact: true });
  await actor.press('ArrowDown');
  await expect(actor).toHaveValue('owner');
  await demo.getByRole('button', { name: 'Race two responses' }).press('Space');
  await expect(demo.locator('[data-sn-node="member"] rect')).toHaveAttribute('data-sn-active', '');
  await expect(demo.locator('[data-sn-node="none"] rect')).not.toHaveAttribute('data-sn-active', '');
  await expect(demo.locator('[data-sn-node="member"] rect')).toHaveCSS('stroke-width', '2px');
  await expect(log).toContainText("WHERE id = :id AND status='pending'");
  await expect(log).toContainText('Client A · COMMIT');
  await expect(log).toContainText('Client B · CONFLICT · ROLLBACK');
  await demo.getByRole('button', { name: 'Remove member', exact: true }).press('Enter');
  await expect(demo.locator('[data-sn-node="removed"] rect')).toHaveAttribute('data-sn-active', '');
  await demo.getByRole('button', { name: 'Reset', exact: true }).press('Enter');
  await expect(demo.locator('[data-sn-node="none"] rect')).toHaveAttribute('data-sn-active', '');
});

test('keeps planet controls usable without WebGL', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });

  await page.goto(world);
  const scene = page.locator('#sn-planet-scene');
  await expect(scene).toHaveAttribute('data-scene-state', 'fallback');
  await expect(scene.locator('[data-scene-poster] svg')).toBeVisible();
  await expect(scene.locator('canvas')).toHaveCount(0);
  await page.getByRole('group', { name: 'Planet theme' }).getByRole('radio', { name: 'Saturn' }).press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-sn-planet', 'saturn');
  await expect(scene.locator('.sn-poster-ring').first()).toBeVisible();
  await expect(page.locator('[data-sn-accent-value]')).toHaveText('#D8C188');
  expect(errors).toEqual([]);
});

test('draws stills under reduced motion and fits the 390px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements = function (...args) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.closest('#sn-planet-scene')) {
        const count = Number(this.canvas.dataset.testDraws ?? 0);
        this.canvas.dataset.testDraws = String(count + 1);
      }
      return original.apply(this, args);
    };
  });
  await page.goto(world);

  const canvas = page.locator('#sn-planet-scene canvas');
  await expect(page.locator('#sn-planet-scene')).toHaveAttribute('data-scene-state', 'ready');
  await expect(canvas).toHaveAttribute('data-test-draws', /^[1-9]/);
  const before = await canvas.getAttribute('data-test-draws');
  const after = await canvas.evaluate((element) => new Promise<string | null>((resolve) => {
    window.setTimeout(() => resolve(element.getAttribute('data-test-draws')), 280);
  }));
  // One initial ResizeObserver callback can redraw the first still.
  expect(Number(after) - Number(before)).toBeLessThanOrEqual(2);
  await page.getByRole('group', { name: 'Hero planet' }).getByRole('radio', { name: 'Sun' }).press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-sn-planet', 'sun');
  await expect.poll(async () => Number(await canvas.getAttribute('data-test-draws'))).toBeGreaterThan(Number(after));
  const width = await page.evaluate(() => ({
    viewport: window.innerWidth,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  expect(width.viewport).toBe(390);
  expect(width.overflow).toBeLessThanOrEqual(0);
});
