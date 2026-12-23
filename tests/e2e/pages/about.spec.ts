import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// One after the other: the room is drawn in software here, and several at once miss the page's own deadline and get the stills.
test.describe.configure({ mode: 'default' });

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`${msg.text()} ${msg.location().url}`); });
  page.on('pageerror', (err) => { if (!/ViewTransition opt-in disabled/i.test(err.message)) errors.push(err.message); });
  return errors;
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const severe = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations
  .filter((v) => v.impact === 'serious' || v.impact === 'critical')
  .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`);

/** Everything the page has to say, whichever way it is shown. */
async function expectWords(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('I’m Hussain.');
  await expect(page.locator('main a[download]')).toHaveAttribute('href', /Hussain-Ali-Hassan-CV\.pdf$/);
  const years = page.getByRole('region', { name: 'From the start' }).getByRole('list').getByRole('listitem');
  await expect(years).toHaveCount(21);
  for (const words of ['University of Bahrain', 'B.Sc. Computer Science', 'Reboot01', 'Native', 'Working proficiency', 'What I work with', 'AI engineering']) {
    await expect(page.locator('main')).toContainText(words);
  }
  await expect(page.locator('.skills')).toHaveCount(6);
  await expect(page.getByRole('link', { name: 'Walk around my room' })).toHaveAttribute('href', /\/room\/$/);
}

/** The same picture of every part, without the live room. */
async function expectStills(page: Page) {
  await expect(page.locator('html.seated, html[data-room], canvas')).toHaveCount(0);
  await expect(page.locator('[data-tools]')).toBeHidden();
  const theme = (await page.locator('html').getAttribute('data-theme')) ?? 'dark';
  const parts = page.locator('[data-part]');
  await expect(parts).toHaveCount(7);
  for (const part of await parts.all()) {
    const picture = part.locator('.still img:visible');
    await expect(picture).toHaveCount(1);
    await picture.scrollIntoViewIfNeeded();
    await expect(picture).toHaveJSProperty('complete', true);
    expect(await picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
    await expect(picture.locator('..')).toHaveClass(theme === 'light' ? 'still__day' : 'still__night');
  }
  for (const el of await page.locator('[data-wall]').all()) await expect(el).toHaveCSS('opacity', '1');
  expect(await overflow(page)).toBeLessThanOrEqual(1);
}

for (const mode of ['scene off', 'reduced motion', 'no JavaScript']) {
  test.describe(mode, () => {
    test.use({ javaScriptEnabled: mode !== 'no JavaScript', reducedMotion: mode === 'reduced motion' ? 'reduce' : 'no-preference' });
    test('every part has its words and its picture', async ({ page }) => {
      const errors = watchErrors(page);
      if (mode === 'reduced motion') await page.addInitScript(() => localStorage.setItem('hht-theme', 'light'));
      await page.goto(mode === 'scene off' ? 'about/?scene=off' : 'about/');
      await expectWords(page);
      await expectStills(page);
      expect(errors).toEqual([]);
    });
  });
}

test('a room that cannot be fetched leaves the stills', async ({ page }) => {
  let asked = 0;
  await page.route('**/about/rooms.bin', (route) => { asked++; return route.abort(); });
  await page.goto('about/?scene=on');
  await expect(page.locator('html.seated')).toHaveCount(0, { timeout: 20_000 });
  expect(asked).toBeGreaterThan(0);
  await expectStills(page);
});

test('inside the laptop of the room there is no way into the room', async ({ page }) => {
  await page.goto('about/?embed=1');
  await expect(page.locator('main a[href$="/room/"]:visible, [data-room-entry]:visible')).toHaveCount(0);
  await expect(page.locator('canvas')).toHaveCount(0);
});

test.describe('live room', () => {
  test.use({ viewport: { width: 1000, height: 640 }, deviceScaleFactor: 1 });
  test('the desk, the light and the theme follow the reader', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Run software WebGL once on desktop');
    test.setTimeout(240_000);
    const slow = { timeout: 60_000 };
    const errors = watchErrors(page);
    const root = page.locator('html');
    const canvas = page.locator('[data-scene] canvas');
    await page.goto('about/?scene=on');
    await expect(root).toHaveAttribute('data-room', 'live', slow);
    await expect(canvas).toBeVisible();
    await expectWords(page);
    /** Middle of the monitor, as it is on screen now. */
    const to = (selector: string, share: number) => page.locator(selector).first().evaluate((el, at) => {
      scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight * at, behavior: 'instant' });
    }, share);

    // A project in the timeline changes the colour of the strips; its words are readable at the reading line.
    const lamp = () => page.locator('[data-about]').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--lamp'));
    await to('.year:has-text("First Go web app")', 0.25);
    await expect.poll(lamp, slow).toBe('#2bff4a');
    await expect(page.locator('.year', { hasText: 'First Go web app' })).toHaveCSS('opacity', '1', slow);

    // Words wait until they are clear of the desk, but a link reached with Tab comes up at once.
    const late = page.locator('.year:has(a)').last();
    await late.evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight * 0.95, behavior: 'instant' }));
    await expect(late).toHaveCSS('opacity', '0', slow);
    await late.getByRole('link').focus();
    await expect(late).toHaveCSS('opacity', '1', slow);
    expect(await late.evaluate((el) => el.getBoundingClientRect().top / innerHeight)).toBeLessThan(0.4);

    // The remote: a colour of the visitor's own, then back to the screen's.
    const light = page.getByRole('button', { name: /^Change the light/ });
    await light.click();
    await expect(light).toHaveAccessibleName('Change the light, now crimson');
    await expect.poll(lamp).toBe('#ff1f2e');
    const pause = page.getByRole('button', { name: 'Pause the films' });
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');

    await page.locator('.hdr [data-theme-toggle]').click();
    await expect(root).toHaveAttribute('data-theme', 'light', slow);
    await expect(root).toHaveAttribute('data-room', 'live');

    await to('#skills', 0.4);
    await expect(page.locator('#skills')).toBeInViewport();
    expect(await severe(page)).toEqual([]);

    // Asking for less motion half way ends the scene and keeps the place.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(canvas).toHaveCount(0, slow);
    await expect(page.locator('[data-part="shelf"]')).toBeInViewport();
    await expect(page.locator('html.seated, html[data-room]')).toHaveCount(0);
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('a picture that fails is asked for again, and the stills take over if it never comes', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Run software WebGL once on desktop');
    test.setTimeout(180_000);
    const slow = { timeout: 60_000 };
    let [desk, tablet] = [0, 0];
    await page.route('**/about/desk-led.avif', (route) => (desk++ ? route.continue() : route.abort()));
    await page.route('**/about/tablet-day.avif', (route) => { tablet++; return route.abort(); });
    await page.goto('about/?scene=on');
    await expect(page.locator('html')).toHaveAttribute('data-room', 'live', slow);
    await expect.poll(() => desk, slow).toBe(2);
    await page.locator('#journey').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    await expect.poll(() => tablet, slow).toBe(2);
    await expect(page.locator('html')).toHaveAttribute('data-room', 'live');
    await page.locator('[data-part="tablet"] .part__text > *').first().evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }));
    await expect(page.locator('html.seated, html[data-room], canvas')).toHaveCount(0, slow);
    await expect(page.locator('[data-part="tablet"] .part__text')).toBeInViewport();
  });

  test('without the sun the room still opens, and leaving it between two parts keeps the place', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Run software WebGL once on desktop');
    test.setTimeout(120_000);
    await page.addInitScript(() => localStorage.setItem('hht-theme', 'light'));
    await page.route('**/about/*-sun.avif', (route) => route.abort());
    await page.goto('about/?scene=on');
    await expect(page.locator('html')).toHaveAttribute('data-room', 'live', { timeout: 60_000 });
    // The tablet is on its way in: more of it than of the desk, though its words are not here yet.
    await page.locator('[data-part="tablet"] .part__text > *').first().evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight * 0.8, behavior: 'instant' }));
    await page.waitForTimeout(3000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html.seated, html[data-room], canvas')).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator('[data-part="tablet"]')).toBeInViewport();
    await expect(page.locator('#end-title')).not.toBeInViewport();
  });

  test('a theme changed while the room loads is the one it opens in', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Run software WebGL once on desktop');
    test.setTimeout(120_000);
    const asked: string[] = [];
    const gate = () => { let open = (): void => undefined; const opened = new Promise<void>((resolve) => { open = resolve; }); return { open, opened }; };
    const [all, sun] = [gate(), gate()];
    await page.route('**/about/wide-*.avif', async (route) => {
      const light = route.request().url().replace(/.*wide-(\w+)\.avif$/, '$1');
      asked.push(light);
      await (light === 'sun' ? sun : all).opened;
      await route.continue();
    });
    await page.goto('about/?scene=on');
    await expect.poll(() => asked.length, { timeout: 30_000 }).toBeGreaterThan(2);
    expect(asked).not.toContain('sun');
    await page.locator('.hdr [data-theme-toggle]').click();
    all.open();
    // Everything the night needs is here, but it is day now: the room waits for the sun.
    await expect.poll(() => asked, { timeout: 30_000 }).toContain('sun');
    await page.waitForTimeout(1500);
    await expect(page.locator('html')).toHaveAttribute('data-room', 'on');
    sun.open();
    await expect(page.locator('html')).toHaveAttribute('data-room', 'live', { timeout: 60_000 });
  });
});

test.describe('live room on an upright window', () => {
  test.use({ viewport: { width: 420, height: 800 }, deviceScaleFactor: 1 });
  test('what has the focus is below the picture, not behind it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Run software WebGL once on desktop');
    test.setTimeout(120_000);
    await page.goto('about/?scene=on');
    await expect(page.locator('html')).toHaveAttribute('data-room', 'live', { timeout: 60_000 });
    const picture = await page.locator('[data-scene]').evaluate((el) => el.getBoundingClientRect().height);
    const links = page.locator('[data-part="desk"] .year a');
    await links.last().focus();
    for (let i = (await links.count()) - 1; i > 0; i--) {
      await page.keyboard.press('Shift+Tab');
      await expect.poll(() => page.evaluate(() => document.activeElement!.getBoundingClientRect().top)).toBeGreaterThanOrEqual(picture);
    }
  });
});
