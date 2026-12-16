import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const root = (page: Page) => page.locator('[data-room]');
const entrance = (page: Page) => page.getByRole('button', { name: 'Enter 3D Experience' });
const classicLink = (page: Page) => page.getByRole('link', { name: 'Back to Classic Portfolio' });

async function enter(page: Page) {
  await page.goto('room/');
  await entrance(page).click();
  await expect(root(page)).toHaveAttribute('data-room-state', 'ready', { timeout: 40_000 });
}

async function expectFullViewportEntrance(page: Page) {
  const viewport = page.viewportSize()!;
  const box = await root(page).locator('[data-room-stage] img').boundingBox();
  expect(box, 'Entrance poster must render').not.toBeNull();
  expect(box!.x).toBeLessThanOrEqual(1);
  expect(box!.y).toBeLessThanOrEqual(1);
  expect(box!.width).toBeGreaterThanOrEqual(viewport.width - 1);
  expect(box!.height).toBeGreaterThanOrEqual(viewport.height - 1);
  const overflow = await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth - window.innerWidth,
    vertical: document.documentElement.scrollHeight - window.innerHeight,
  }));
  expect(overflow.horizontal, 'Static entrance must not scroll horizontally').toBeLessThanOrEqual(1);
  expect(overflow.vertical, 'Static entrance must not scroll vertically').toBeLessThanOrEqual(1);
}

test('home and the static room entrance load no Three before entering', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  await page.goto('./');
  const homeEntrance = page.getByRole('link', { name: 'Explore the 3D Room' });
  await expect(homeEntrance).toBeVisible();
  await expect(homeEntrance.locator('img')).toBeVisible();
  await Promise.all([page.waitForURL(/\/room\/?$/), homeEntrance.click()]);
  await expect(entrance(page)).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await expectFullViewportEntrance(page);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await classicLink(page).click();
  await expect(homeEntrance).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect(entrance(page)).toBeVisible();
  await page.goForward();
  await expect(homeEntrance).toBeVisible();
  expect(requested.filter((url) => /\/models\/room\/|\/draco\/|\/three[.-]|\/runtime[.-]/i.test(url))).toEqual([]);
});

test('the static entrance replaces the duplicated fallback and links back without scripting', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(new URL('room/', baseURL).href);
    await expect(page.getByRole('heading', { name: 'The Crimson Room' })).toBeVisible();
    await expect(entrance(page)).toHaveCount(0);
    await expect(classicLink(page)).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(page.locator('[data-room-content]')).toHaveCount(0);
    await expect(page.getByText('University of Bahrain')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Download résumé (PDF)' })).toHaveCount(0);
    await classicLink(page).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Hussain Ali H. Hameed');
  } finally {
    await context.close();
  }
});

test('the room offers the classic portfolio if WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      if (name.startsWith('webgl')) return null;
      return Reflect.apply(original, this, [name, ...args]);
    } as typeof original;
  });
  await page.goto('room/');
  await entrance(page).click();
  await expect(root(page)).toHaveAttribute('data-room-state', 'fallback');
  await expect(page.getByRole('status')).toContainText('WebGL is unavailable');
  await classicLink(page).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Hussain Ali H. Hameed');
});

test('a failed model can be retried from the static fallback', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const model = '**/models/room/*.glb';
  await page.route(model, (route) => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.goto('room/');
  await entrance(page).click();
  await expect(root(page)).toHaveAttribute('data-room-state', 'fallback');
  await page.unroute(model);
  await page.getByRole('button', { name: 'Retry 3D Experience' }).click();
  await expect(root(page)).toHaveAttribute('data-room-state', 'ready', { timeout: 40_000 });
});

test('keyboard and touch controls open the real portfolio and Escape returns focus', async ({ page, isMobile }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await enter(page);
  await expect(page.locator('[data-room-render] canvas')).toBeVisible();
  await expect(root(page)).toHaveAttribute('data-room-reduced-active', 'true');
  const objects = page.getByRole('button', { name: 'Objects', exact: true });
  await expect(objects).toBeFocused();
  if (isMobile) await objects.tap();
  else await page.keyboard.press('Enter');
  const list = page.getByRole('dialog', { name: 'Objects' });
  const monitor = list.locator('[data-object="monitor"]');
  if (isMobile) await monitor.tap();
  else {
    await monitor.focus();
    await page.keyboard.press('Enter');
  }
  await expect(root(page)).toHaveAttribute('data-room-state', 'monitor');
  const screen = page.locator('iframe[title="Portfolio on the room monitor"]');
  await expect(screen).toHaveAttribute('src', /\/\?embed=1$/);
  await expect(page.locator('[data-room-screen]')).not.toHaveAttribute('data-fullscreen', '');
  const portfolio = screen.contentFrame();
  await expect(portfolio.getByRole('heading', { level: 1 })).toHaveAccessibleName('Hussain Ali H. Hameed');
  await expect(portfolio.locator('[data-room-entry]')).toBeHidden();
  // Framed pages opt out of cross-document view transitions, which crash Chromium on Linux here.
  await expect.poll(() => portfolio.locator('html').evaluate(() => [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .filter((rule) => rule.constructor.name === 'CSSViewTransitionRule')
    .map((rule) => (rule as CSSRule & { navigation: string }).navigation)
    .at(-1))).toBe('none');
  await page.getByRole('button', { name: 'Open full screen' }).click();
  await expect(page.locator('[data-room-screen]')).toHaveAttribute('data-fullscreen', '');
  await portfolio.getByRole('link', { name: 'Explore my work' }).click();
  await expect(portfolio.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
  const download = page.waitForEvent('download');
  await portfolio.getByRole('link', { name: /Résumé/i }).first().click();
  expect((await download).suggestedFilename()).toBe('Hussain-Ali-Hassan-CV.pdf');
  await portfolio.locator('main').focus();
  await page.keyboard.press('Escape');
  await expect(screen).toHaveCount(0);
  await expect(objects).toBeFocused();
  await objects.click();
  await list.locator('[data-object="bookshelf"]').click();
  await expect(page.getByRole('dialog', { name: 'Education' }).getByText('University of Bahrain')).toBeVisible();
  expect(errors).toEqual([]);
});

test('framing the room disables 3D entry', async ({ page, baseURL }) => {
  await page.goto('./');
  await page.evaluate((src) => {
    const frame = document.createElement('iframe');
    frame.title = 'Framed room';
    frame.src = src;
    document.body.prepend(frame);
  }, new URL('room/', baseURL).href);
  const framed = page.frameLocator('iframe[title="Framed room"]');
  await expect(framed.getByRole('link', { name: 'Open the 3D room in a new tab' })).toBeVisible();
  await expect(framed.getByRole('button', { name: 'Enter 3D Experience' })).toHaveCount(0);
  await expect(framed.locator('canvas')).toHaveCount(0);
});

test('graphics controls update the pipeline and retain manual choices', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop exercises the full software-rendered graphics matrix.');
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('console', (entry) => {
    if (entry.type() === 'error' && /shader|webgl.*error/i.test(entry.text())) errors.push(entry.text());
  });
  await enter(page);
  await page.getByRole('button', { name: 'Graphics settings' }).click();
  const form = page.getByRole('dialog', { name: 'Graphics settings' });
  const select = (name: string, value: string) => form.locator(`select[name="${name}"]`).selectOption(value);
  const apply = async () => {
    await form.getByRole('button', { name: 'Apply' }).click();
    await expect(form.getByText('Graphics settings applied.')).toBeVisible({ timeout: 40_000 });
  };
  for (const [preset, lod, texture] of [['low', '2', '512'], ['medium', '1', '1024'], ['high', '0', '2048'], ['ultra', '0', '4096']]) {
    await select('preset', preset!);
    await apply();
    await expect(root(page)).toHaveAttribute('data-room-preset', preset!);
    await expect(root(page)).toHaveAttribute('data-room-lod', lod!);
    await expect(root(page)).toHaveAttribute('data-room-texture', texture!);
    await expect(root(page)).toHaveAttribute('data-room-model', `room-lod${lod}.glb`);
  }
  const overrides = {
    lod: '1', texture: '512', resolution: '0.65', reflections: 'off', ao: 'high', bloom: '0.5',
    aa: 'fxaa', post: 'low', detail: '0', adaptive: 'false', fps: '0', motion: 'false',
    sensitivity: '1.5', volume: '0.75', reduced: 'on', overlay: 'true',
  };
  for (const [name, value] of Object.entries(overrides)) await select(name, value);
  await apply();
  for (const [name, value] of Object.entries(overrides)) await expect(root(page)).toHaveAttribute(`data-room-${name}`, value);
  await expect(root(page)).toHaveAttribute('data-room-tex', '512');
  await expect(root(page)).toHaveAttribute('data-room-pr', '0.65');
  await expect(root(page)).toHaveAttribute('data-room-aa-active', 'fxaa');
  expect(Number(await root(page).getAttribute('data-room-hidden-detail'))).toBeGreaterThan(0);
  await form.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.locator('[data-room-performance]')).toContainText('draws', { timeout: 15_000 });
  await enter(page);
  await expect(root(page)).toHaveAttribute('data-room-volume', '0.75');
  await expect(root(page)).toHaveAttribute('data-room-overlay', 'true');
  await page.getByRole('button', { name: 'Graphics settings' }).click();
  await form.getByRole('button', { name: 'Auto-detect' }).click();
  await expect(root(page)).toHaveAttribute('data-room-preset', 'auto');
  await form.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(root(page)).toHaveAttribute('data-room-volume', '0.25');
  expect(errors).toEqual([]);
});

test('intro can be skipped and lighting/audio controls have live effects', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Uses desktop keyboard to skip the cinematic.');
  test.slow();
  await page.goto('room/');
  await entrance(page).click();
  const skip = page.getByRole('button', { name: 'Skip intro' });
  await expect(skip).toBeVisible({ timeout: 40_000 });
  await page.keyboard.press('Space');
  await expect(root(page)).toHaveAttribute('data-room-state', 'ready');
  const objects = page.getByRole('button', { name: 'Objects', exact: true });
  await objects.click();
  await page.locator('[data-object="remote"]').click();
  const lighting = page.getByRole('dialog', { name: 'Lighting' });
  await lighting.getByLabel('LED colour').selectOption('#6ba5ff');
  await expect(root(page)).toHaveAttribute('data-room-led', '#6ba5ff');
  await lighting.getByRole('button', { name: 'All lights off' }).click();
  await expect(root(page)).toHaveAttribute('data-room-led-level', '0');
  await expect(root(page)).toHaveAttribute('data-room-ambient', '0');
  await lighting.getByRole('button', { name: 'Close' }).click();
  await objects.click();
  await page.locator('[data-object="headphones"]').click();
  const audio = page.getByRole('dialog', { name: 'Ambient audio' });
  const toggle = audio.getByRole('button', { name: 'Ambient audio' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

test('axe passes for the static room and the interactive object dialog', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('room/');
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([]);
  await entrance(page).click();
  await expect(root(page)).toHaveAttribute('data-room-state', 'ready', { timeout: 40_000 });
  await page.getByRole('button', { name: 'Objects', exact: true }).click();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([]);
});
