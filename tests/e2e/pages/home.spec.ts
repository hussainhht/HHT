import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()} ${msg.location().url}`);
  });
  page.on('pageerror', (err) => {
    // Chromium headless fires a benign ViewTransition abort on MPA navigation when opt-in settles late
    if (/ViewTransition opt-in disabled/i.test(err.message)) return;
    errors.push(`pageerror: ${err.message}`);
  });
  return errors;
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'Page must not overflow horizontally').toBeLessThanOrEqual(1);
}

test.describe('Home & 3D room entrance', () => {
  test('shows the portfolio and navigates to the room', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('?scene=off');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hussain');
    await expect(page.locator('.hero__role')).toHaveText('Full-Stack Developer');
    await expect(page.locator('.hero__slogan')).toContainText('Always building. Always evolving.');
    await expect(page.locator('.hero__cta a[download]')).toHaveAttribute('href', /Hussain-Ali-Hassan-CV\.pdf$/);

    // The tower window leads to the room through one image link.
    const roomLink = page.getByRole('link', { name: 'Explore the 3D Room' });
    await expect(roomLink).toBeVisible();
    await expect(roomLink.locator('img')).toBeVisible();
    await expect(page.locator('[data-orrery], [data-orrery-card], [data-orrery-toggle], [data-orrery-domain], .orr__node')).toHaveCount(0);

    const work = page.getByRole('region', { name: 'Selected Work' });
    await expect(work.getByRole('article')).toHaveCount(6);
    await expect(work.getByRole('article').getByRole('img')).toHaveCount(6);
    await expect(work.getByRole('link', { name: /^(Read the case study|View Project) for/ })).toHaveCount(6);
    await expect(work.getByRole('link', { name: /^Open live demo for/ })).toHaveCount(4);
    await expect(work.getByRole('list', { name: 'More builds' }).getByRole('listitem')).toHaveCount(8);
    await expect(work).not.toContainText(/pull requests merged by me|time to first playable build|rust unit tests|verified · repo/i);
    await expect(work.getByRole('article', { name: 'Devil Patrick' })).toContainText('built entirely by AI agents');
    await expect(work.getByRole('article', { name: 'Bombing Bad' })).toContainText('Team of 3');

    await expectNoHorizontalOverflow(page);
    await expect(page.locator('canvas')).toHaveCount(0);
    // The room link navigates to the static entrance; no 3D starts on the way.
    await Promise.all([page.waitForURL(/\/room\/?$/), roomLink.click()]);
    await expect(page.getByRole('button', { name: 'Enter 3D Experience' })).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    await page.waitForLoadState('networkidle');

    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
});

test('home passes axe serious and critical checks', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop audit');
  await page.goto('?scene=off');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id)).toEqual([]);
});

async function expectStatic(page: Page) {
  await expect(page.locator('html.walk, html[data-walk], canvas')).toHaveCount(0);
  await expect(page.locator('[data-orrery], [data-orrery-toggle]')).toHaveCount(0);
  await expect(page.locator('#hero-title')).toHaveCSS('opacity', '1');
  await expect(page.getByRole('link', { name: 'Explore the 3D Room' })).toBeVisible();
  const stops = page.locator('[data-stop]');
  expect(await stops.evaluateAll(nodes => nodes.map(n => n.id || 'hero'))).toEqual([
    'hero', 'about', 'spatial-network', 'devil-patrick', 'grid-dominion',
    'guidely', 'procurely', 'bombing-bad', 'more-builds', 'the-room', 'contact',
  ]);
  const theme = await page.locator('html').getAttribute('data-theme') ?? 'dark';
  for (const stop of await stops.all()) {
    const title = stop.locator('h1, h2:not(.visually-hidden), h3, .window__label');
    await title.scrollIntoViewIfNeeded();
    await expect(title).toBeVisible();
    await expect(title).toHaveText(/\S/);
    const room = await stop.getAttribute('id') === 'the-room';
    const image = stop.locator(room ? '.window img' : '.still:visible img');
    await expect(image).toHaveCount(1);
    if (!room) await expect(image).toHaveAttribute('src', new RegExp('-' + theme + '-wide.webp$'));
    await image.scrollIntoViewIfNeeded();
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete)).toBe(true);
    expect.soft(await image.evaluate((img: HTMLImageElement) => img.naturalWidth), await image.getAttribute('src') ?? '').toBeGreaterThan(0);
  }
  await expectNoHorizontalOverflow(page);
  await expect(page.locator('canvas')).toHaveCount(0);
}

for (const mode of ['scene off', 'reduced motion', 'no JavaScript']) {
  test.describe(mode, () => {
    test.use({
      javaScriptEnabled: mode !== 'no JavaScript',
      reducedMotion: mode === 'reduced motion' ? 'reduce' : 'no-preference',
    });
    test('shows the text and active still at every stop', async ({ page }) => {
      const errors = watchErrors(page);
      if (mode === 'reduced motion') await page.addInitScript(() => localStorage.setItem('hht-theme', 'light'));
      await page.goto(mode === 'scene off' ? '?scene=off' : '');
      if (mode === 'reduced motion') await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      await expectStatic(page);
      expect(errors).toEqual([]);
    });
  });
}

test('embedded portfolio omits the room and never probes WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(target, canvas, args) {
        if (/webgl/i.test(args[0])) document.documentElement.dataset.webglRequested = 'yes';
        return Reflect.apply(target, canvas, args);
      },
    });
  });
  await page.goto('?embed=1', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-embed');
  await expect(page.locator('[data-room-entry]')).toBeHidden();
  await expect(page.locator('[data-plan]')).toBeHidden();
  await expect(page.locator('canvas, html.walk, html[data-webgl-requested]')).toHaveCount(0);
});

test('aborted model restores the static portfolio', async ({ page }) => {
  const model = '**/monument/monument.bin';
  await page.route(model, route => route.abort());
  await Promise.all([page.waitForRequest(model), page.goto('?scene=on')]);
  await expectStatic(page);
  await page.locator('#about a').click();
  await expect(page).toHaveURL(/\/about\/$/);
});

test.describe('live monument', () => {
  test.use({ viewport: { width: 1120, height: 600 }, deviceScaleFactor: 1 });
  test('scroll, keyboard, floor plan and theme work in one scene', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Run software WebGL once on desktop');
    test.setTimeout(360_000);
    const errors = watchErrors(page);
    const root = page.locator('html');
    const canvas = page.locator('[data-scene] canvas');
    const slow = { timeout: 100_000 };
    await page.goto('?scene=on');
    await expect(root).toHaveAttribute('data-walk', 'live', { timeout: 60_000 });
    await expect(canvas).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(1);
    const spatial = page.locator('#spatial-network [data-plate]');
    const devil = page.locator('#devil-patrick [data-plate]');
    for (const plate of [spatial, devil]) {
      await plate.evaluate(el => {
        const stop = el.closest('[data-stop]')!;
        window.scrollTo({ top: scrollY + stop.getBoundingClientRect().top, behavior: 'instant' });
      });
      await expect(plate).toHaveClass(/is-here/, slow);
      await expect(plate).toHaveCSS('clip-path', 'inset(0px)', slow);
    }
    await expect(spatial).not.toHaveClass(/is-here/, slow);
    await expect(spatial).toHaveCSS('pointer-events', 'none');
    await devil.getByRole('link').last().focus();
    const grid = page.locator('#grid-dominion [data-plate]');
    await expect(grid).toHaveCSS('pointer-events', 'none');
    await page.keyboard.press('Tab');
    await expect(grid.getByRole('link').first()).toBeFocused();
    await expect(grid).toHaveCSS('clip-path', 'inset(0px)', slow);
    const theme = await root.getAttribute('data-theme');
    await page.locator('.hdr [data-theme-toggle]').click();
    await expect(root).toHaveAttribute('data-theme', theme === 'dark' ? 'light' : 'dark', slow);
    await expect(root).toHaveAttribute('data-walk', 'live');
    await expect(canvas).toBeVisible();
    // The ambient motion can be stopped without stopping the walk (WCAG 2.2.2).
    const pause = page.getByRole('button', { name: 'Pause the moving scenery' });
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    const plan = page.getByRole('navigation', { name: 'Floor plan' });
    const link = plan.getByRole('link', { name: 'Guidely' });
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'location', slow);
    await expect(page.locator('#guidely')).toBeInViewport(slow);
    await expect(page.locator('#guidely [data-plate]')).toHaveClass(/is-here/, slow);
    await plan.getByRole('link', { name: 'The room' }).click();
    const entrance = page.getByRole('link', { name: 'Explore the 3D Room' });
    await expect(entrance).toHaveCSS('opacity', '1', slow);
    await expect(entrance).toHaveCSS('pointer-events', 'auto', slow);
    await expect(entrance).toBeInViewport(slow);
    // The visitor can opt out mid-walk without being sent to the bottom of the shorter static page.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(canvas).toHaveCount(0);
    await expect(entrance).toBeInViewport();
    await expect(page.locator('html.walk, html[data-walk]')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
});
