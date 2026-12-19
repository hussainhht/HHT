import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const world = 'work/spatial-network/';

test.use({
  reducedMotion: 'reduce',
  launchOptions: {
    args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
});

test('loads the concise case study, honest disclosures, and synchronized keyboard theme selection', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => {
    if (/ViewTransition opt-in disabled/i.test(error.message)) return;
    errors.push(error.message);
  });

  await page.goto(world, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1, name: 'Spatial Network', exact: true })).toBeVisible();
  await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(5, 8, 22)');
  await expect(page.locator('#sn-planet-scene')).toHaveAttribute('data-scene-state', 'ready');

  for (const href of [
    'https://hussainhht.github.io/Spacial-Network/',
    'https://github.com/hussainhht/Spacial-Network',
    'https://showroom.reboot01.com/projects/social-network-hussainali7',
  ]) {
    await expect(page.locator(`main a[href="${href}"]`).first()).toBeVisible();
  }

  const text = await page.locator('main').innerText();
  expect(text).not.toMatch(/SN-\d\d/);
  expect(text).toMatch(/shortlisted \(not winner\)/i);
  expect(text).toMatch(/four-agent/i);
  expect(text).toMatch(/procedural/i);
  expect(text).toContain('53 of 58');

  const picker = page.getByRole('group', { name: 'Planet theme' });
  const earth = picker.getByRole('radio', { name: 'Earth' });
  await expect(earth).toBeChecked();
  await earth.focus();
  await expect(picker.getByRole('radio', { name: 'Mars' })).toBeEnabled();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(picker.getByRole('radio', { name: 'Mars' })).toBeFocused();
  await expect(picker.getByRole('radio', { name: 'Mars' })).toBeChecked();
  await expect(page.locator('[data-sn-accent-value]')).toHaveText('#D8794E');
  const accent = () => page.locator('html').evaluate((root) => getComputedStyle(root).getPropertyValue('--w-accent').trim());
  await expect.poll(accent).toBe('#d8794e');

  await page.reload();
  await expect(picker.getByRole('radio', { name: 'Mars' })).toBeChecked();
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

test('every screenshot renders and enlarges in the viewer', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(world, { waitUntil: 'networkidle' });

  const gallery = page.getByTestId('spatial-network-gallery');
  await gallery.scrollIntoViewIfNeeded();
  const thumbs = gallery.locator('.sn-shot img');
  await expect(thumbs).toHaveCount(5);
  for (const img of await thumbs.all()) {
    await expect(img).toBeVisible();
    expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  }

  const links = gallery.getByRole('link', { name: /Enlarge screenshot:/ });
  await links.first().click();
  const dialog = gallery.getByRole('dialog');
  await expect(dialog).toBeVisible();
  for (let n = 1; n <= 5; n++) {
    await expect(dialog).toContainText(`${n} / 5`);
    await expect
      .poll(() => dialog.locator('img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth))
      .toBeGreaterThan(0);
    if (n < 5) await dialog.getByRole('button', { name: 'Next screenshot' }).click();
  }
  await page.keyboard.press('ArrowLeft');
  await expect(dialog).toContainText('4 / 5');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(links.nth(3)).toBeFocused();
  expect(errors).toEqual([]);
});

test('draws stills under reduced motion, passes axe, and fits the 390px viewport', async ({ page }) => {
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
  await page.goto(world, { waitUntil: 'networkidle' });

  const canvas = page.locator('#sn-planet-scene canvas');
  await expect(page.locator('#sn-planet-scene')).toHaveAttribute('data-scene-state', 'ready');
  await expect(canvas).toHaveAttribute('data-test-draws', /^[1-9]/);
  const before = await canvas.getAttribute('data-test-draws');
  const after = await canvas.evaluate((element) => new Promise<string | null>((resolve) => {
    window.setTimeout(() => resolve(element.getAttribute('data-test-draws')), 280);
  }));
  expect(Number(after) - Number(before)).toBeLessThanOrEqual(2);
  await page.getByRole('group', { name: 'Planet theme' }).getByRole('radio', { name: 'Sun' }).press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-sn-planet', 'sun');
  await expect.poll(async () => Number(await canvas.getAttribute('data-test-draws'))).toBeGreaterThan(Number(after));

  const width = await page.evaluate(() => ({
    viewport: window.innerWidth,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  expect(width.viewport).toBe(390);
  expect(width.overflow).toBeLessThanOrEqual(0);

  const axe = await new AxeBuilder({ page }).include('main').analyze();
  const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious).toEqual([]);
});

test('remains readable with JavaScript disabled', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, ...(baseURL ? { baseURL } : {}) });
  const page = await context.newPage();
  await page.goto(world);
  await expect(page.getByRole('heading', { level: 1, name: 'Spatial Network' })).toBeVisible();
  await expect(page.locator('#sn-system')).toBeVisible();
  await expect(page.getByTestId('spatial-network-gallery').locator('.sn-shot img')).toHaveCount(5);
  await context.close();
});
