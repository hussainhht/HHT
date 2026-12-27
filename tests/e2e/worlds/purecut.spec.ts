import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/purecut/';
const REPO = 'https://github.com/hussainhht/PureCut';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => { if (!/ViewTransition opt-in disabled/i.test(e.message)) errors.push(e.message); });
  return errors;
}

/** The colour of a point of the canvas, in fractions of its size. */
const pixel = (page: Page, x: number, y: number) =>
  page.locator('[data-canvas]').evaluate((c: HTMLCanvasElement, [x, y]) => [...c.getContext('2d')!.getImageData(Math.round(c.width * x!), Math.round(c.height * y!), 1, 1).data], [x, y]);

test.describe('PureCut project page', () => {
  test('introduces the project, says what it cannot do and credits the films', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1, name: 'PureCut' })).toBeVisible();
    const main = page.locator('main');
    await expect(main).toContainText('The original stays exactly as it was');
    await expect(main).toContainText('It can miss things');
    await expect(main).toContainText('© Blender Foundation');
    await expect(main.locator('a[href="https://creativecommons.org/licenses/by/3.0/"]')).toBeVisible();
    await expect(main.locator(`a[href="${REPO}"]`).first()).toBeVisible();
    await expect(page.getByTestId('purecut-flow').getByRole('heading', { level: 3 })).toHaveText(['Your film', 'Analyse', 'Signals', 'Plan', 'Edit list', 'Render', 'Check']);
    await expect(main.getByRole('link', { name: 'Next: Bombing Bad' })).toBeVisible();
    expect(await page.content()).not.toMatch(/tel:|\+973/i);
    expect(errors).toEqual([]);
  });

  test('fetches the reel only when asked, plays an edit and stops after it', async ({ page }) => {
    const errors = collectErrors(page);
    const fetched: string[] = [];
    page.on('request', (r) => { if (/reel.*\.mp4/.test(r.url())) fetched.push(r.url()); });
    await page.goto(ROUTE, { waitUntil: 'networkidle' });
    expect(fetched).toEqual([]);

    const word = page.getByRole('button', { name: /^0:05\s*A swear word/ });
    await word.click();
    await expect(page.getByRole('button', { name: 'Pause the reel' })).toBeVisible();
    await expect(page.locator('[data-says]')).toContainText('***', { timeout: 15_000 });
    await expect(word).toHaveClass(/is-now/);
    await expect(page.locator('[data-studio]')).toHaveClass(/is-live/);
    await expect(page.getByRole('button', { name: 'Play the reel' })).toBeVisible({ timeout: 15_000 });
    expect(fetched.length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('the red line trades the original for the copy, also from the keyboard', async ({ page }) => {
    await page.goto(ROUTE, { waitUntil: 'networkidle' });
    const seek = page.getByRole('slider', { name: 'Position in the reel' });
    await seek.fill('48.5');
    await expect(page.locator('[data-studio]')).toHaveClass(/is-live/, { timeout: 15_000 });
    await expect(page.locator('[data-clock]')).toHaveText('0:48');

    const wipe = page.getByRole('slider', { name: 'How much of the original to show' });
    await wipe.focus();
    await page.keyboard.press('End');
    await expect(page.locator('[data-stage]')).toHaveAttribute('style', /--cut: 100%/);
    await expect.poll(() => pixel(page, 0.62, 0.36)).not.toEqual([0, 0, 0, 0]);
    const original = await Promise.all([0.4, 0.5, 0.6, 0.7].map((x) => pixel(page, x, 0.4)));
    await page.keyboard.press('Home');
    await expect(page.locator('[data-stage]')).toHaveAttribute('style', /--cut: 0%/);
    await expect.poll(async () => JSON.stringify(await Promise.all([0.4, 0.5, 0.6, 0.7].map((x) => pixel(page, x, 0.4))))).not.toBe(JSON.stringify(original));
  });

  test('screenshots open in a viewer that keys can drive', async ({ page }) => {
    await page.goto(ROUTE, { waitUntil: 'networkidle' });
    const gallery = page.getByTestId('purecut-gallery');
    const first = gallery.getByRole('link').first();
    await first.click();
    const viewer = gallery.getByRole('dialog', { name: 'Screenshot viewer' });
    await expect(viewer).toContainText('1 / 4');
    await page.keyboard.press('ArrowRight');
    await expect(viewer).toContainText('2 / 4');
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`fits the screen and passes axe in the ${theme} theme`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('hht-theme', t), theme);
      await page.goto(ROUTE, { waitUntil: 'networkidle' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    });
  }

  test('reads without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(ROUTE);
    await expect(page.getByRole('heading', { level: 1, name: 'PureCut' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'What PureCut changed in this reel' }).getByRole('listitem')).toHaveCount(4);
    await expect(page.locator('[data-play], [data-wipe], [data-seek]').first()).toBeHidden();
    await expect(page.getByTestId('purecut-gallery').locator('a[data-shot]')).toHaveCount(4);
    await context.close();
  });

  test('the homepage room leads here', async ({ page }) => {
    await page.goto('?scene=off', { waitUntil: 'networkidle' });
    const card = page.getByRole('article', { name: 'PureCut' });
    await expect(card.locator(`a[href="${REPO}"]`)).toBeVisible();
    await Promise.all([page.waitForURL(/\/work\/purecut\/?$/), card.getByRole('link', { name: 'Read the case study for PureCut' }).click()]);
    await expect(page.getByRole('heading', { level: 1, name: 'PureCut' })).toBeVisible();
  });
});
