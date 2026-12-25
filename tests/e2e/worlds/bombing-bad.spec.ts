import { existsSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const ROUTE = 'work/bombing-bad/';
const GAME = 'https://hussainhht.github.io/bomberman-dom/';
const REPO = 'https://github.com/hussainhht/bomberman-dom';
const published = (file: string) => existsSync(join(process.cwd(), 'public/worlds/bombing-bad', file));

/** Stands in for the published game, so no test touches the network. It remembers the keys it receives. */
const stubGame = (context: BrowserContext) =>
  context.route('https://hussainhht.github.io/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="en"><title>Stub game</title><input aria-label="Nickname"><script>window.keys=[];addEventListener("keydown",e=>keys.push(e.key))</script></html>',
    }),
  );

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    // A video that is not in public/ yet is not a defect of the page; once the file is there, this stops matching.
    const file = m.location().url.split('/worlds/bombing-bad/')[1];
    if (m.type() === 'error' && !(file && !published(file))) errors.push(m.text());
  });
  page.on('pageerror', (e) => {
    if (/ViewTransition opt-in disabled/i.test(e.message)) return;
    errors.push(e.message);
  });
  return errors;
}

const open = (page: Page) => page.goto(ROUTE, { waitUntil: 'networkidle' });
const gameKeys = (page: Page) =>
  page.frameLocator('dialog[data-play-dialog] iframe').locator('body').evaluate(() => (window as unknown as { keys: string[] }).keys);

test.beforeEach(async ({ context }) => stubGame(context));

test.describe('Bombing Bad project page', () => {
  test('introduces the project honestly, credits the team and links the repository', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page);

    await expect(page.getByRole('heading', { level: 1, name: /Bombing\s*Bad/ })).toBeVisible();
    const main = page.locator('main');
    const hero = page.locator('.bb-hero');
    await expect(hero).toContainText('Quick Start');
    await expect(hero).toContainText('Enter Lobby');
    await expect(main).toContainText('Bader Alafoo led the team');
    await expect(main).toContainText('Qasim Alnashaba');
    await expect(main).toContainText('The characters, four of the arenas and the restaurant were drawn with image generators, and the menu music was generated too.');
    await expect(main).toContainText('Claude co-wrote several of my commits');
    await expect(main).toContainText('A student fan project. Breaking Bad, its characters and its names belong to their owners');
    await expect(page.locator(`main a[href="${REPO}"]`).first()).toBeVisible();

    const html = await page.content();
    expect(html).not.toMatch(/tel:|\+973/i);
    expect(await main.innerText()).not.toMatch(/(?<!\d)[136]\d{3}[ -]?\d{4}(?!\d)/);
    expect(await main.innerText()).not.toMatch(/automated tests|touch controls/i); // the owner asked for both to go
    expect(errors).toEqual([]);
  });

  test('Play opens the game in a full window, keeps its keys, and Close puts the page back', async ({ page, isMobile }) => {
    test.skip(isMobile, 'playing needs a keyboard');
    const errors = collectErrors(page);
    await open(page);
    const link = page.getByRole('link', { name: 'Play now' });
    const dialog = page.getByRole('dialog', { name: 'Play Bombing Bad' });
    const frame = dialog.locator('iframe');
    await expect(frame).toHaveCount(0);

    await page.evaluate(() => scrollTo({ top: 80, behavior: 'instant' }));
    await link.focus();
    const scrolled = await page.evaluate(() => scrollY);
    await page.keyboard.press('Enter');

    await expect(dialog).toBeVisible();
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute('src', GAME);
    await expect(frame).toHaveAttribute('title', /Bombing Bad/);
    const size = (await dialog.boundingBox())!;
    expect(size.width).toBeCloseTo(1440, 0);
    expect(size.height).toBeCloseTo(900, 0);
    await expect(frame).toBeFocused();
    await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');

    await page.keyboard.press('w');
    await page.keyboard.press('Escape');
    await expect.poll(() => gameKeys(page)).toEqual(['w', 'Escape']);
    await page.frameLocator('dialog[data-play-dialog] iframe').getByRole('textbox').click();
    await page.keyboard.press('Escape');
    await expect.poll(() => gameKeys(page)).toEqual(['w', 'Escape', 'Escape']);
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(link).toBeFocused();
    await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');
    expect(await page.evaluate(() => scrollY)).toBe(scrolled);

    // A mouse click opens a fresh frame, and Escape from the window's own controls closes it.
    await link.click();
    await expect(frame).toHaveCount(1);
    await expect(frame).toBeFocused();
    await dialog.getByRole('button', { name: 'Close' }).focus();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a Ctrl or Meta click on Play is left to the browser', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the Play link is for keyboards');
    await open(page);
    const taken = await page.getByRole('link', { name: 'Play now' }).evaluate((link) =>
      [{ ctrlKey: true }, { metaKey: true }].map((modifier) => {
        let prevented = true;
        // Runs after the page's own listener: note what it did, then stop the test browser from opening tabs.
        link.addEventListener('click', (e) => { prevented = e.defaultPrevented; e.preventDefault(); }, { once: true });
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...modifier }));
        return prevented;
      }),
    );
    expect(taken).toEqual([false, false]);
    await expect(page.locator('dialog[data-play-dialog]')).toBeHidden();
    await expect(page.locator('iframe')).toHaveCount(0);
  });

  test('touch screens can play too, and are told how', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only');
    await open(page);
    await page.locator('main [data-play]').click();
    const dialog = page.locator('dialog[data-play-dialog]');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Move with the pad. Bomb and ability sit on the right.')).toBeVisible();
    await expect(dialog.getByText('Move with WASD')).toBeHidden();
    await expect(page.locator('iframe')).toHaveCount(1);
  });

  test('the van drives right as the page scrolls down, and back as it scrolls up', async ({ page }) => {
    await open(page);
    const van = page.locator('[data-rv]');
    const x = () => van.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    const road = await van.evaluate((el) => {
      const hero = el.closest('section')!;
      return { bottom: hero.offsetTop + hero.offsetHeight, width: hero.offsetWidth };
    });
    const start = Math.max(0, road.bottom - page.viewportSize()!.height);
    const scroll = (y: number) => page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    expect(await x()).toBe(0);
    await scroll(start + (road.bottom - start) * 0.4);
    await expect.poll(x).toBeGreaterThan(road.width * 0.2);
    const half = await x();
    await scroll(road.bottom);
    await expect.poll(async () => (await van.boundingBox())!.x).toBeGreaterThan(road.width);
    expect(await x()).toBeGreaterThan(half);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await scroll(0);
    await expect.poll(x).toBe(0);
  });

  test('under reduced motion the van stays parked', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const before = await page.locator('[data-rv]').evaluate((el) => el.getBoundingClientRect().left);
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(300);
    expect(await page.locator('[data-rv]').evaluate((el) => el.getBoundingClientRect().left)).toBe(before);
  });

  test('the match on the outdoor screen can be paused and resumed', async ({ page }) => {
    await open(page);
    const video = page.locator('[data-loop-video]');
    const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused);
    await page.getByRole('button', { name: 'Pause the match' }).click();
    const resume = page.getByRole('button', { name: 'Play the match' });
    await expect(resume).toBeVisible();
    await expect.poll(paused).toBe(true);
    await resume.click();
    await expect(page.getByRole('button', { name: 'Pause the match' })).toBeVisible();
    if (published('loop.mp4')) await expect.poll(paused).toBe(false);
  });

  test('under reduced motion no video downloads or plays until asked', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const videos: string[] = [];
    page.on('request', (r) => { if (/\/worlds\/bombing-bad\/.+\.mp4/.test(r.url())) videos.push(r.url()); });
    await open(page);
    await page.locator('#bb-film').scrollIntoViewIfNeeded();
    const button = page.getByRole('button', { name: 'Play the match' });
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeVisible();
    await page.waitForTimeout(800);
    expect(videos).toEqual([]);
    expect(await page.locator('video').evaluateAll((all) => (all as HTMLVideoElement[]).every((v) => v.paused && !v.autoplay))).toBe(true);

    await Promise.all([page.waitForRequest(/\/worlds\/bombing-bad\/loop.*\.mp4/), button.click()]);
    await expect(page.getByRole('button', { name: 'Pause the match' })).toBeVisible();
  });

  test('the published loop and film play', async ({ page }) => {
    const files = ['loop.av1.mp4', 'loop.mp4', 'film.av1.mp4', 'film.mp4'];
    test.skip(!files.every(published), 'the videos are not in public/worlds/bombing-bad/ yet');
    const errors = collectErrors(page);
    await open(page);
    for (const file of files) expect((await page.request.head(`worlds/bombing-bad/${file}`)).status(), file).toBe(200);
    await expect.poll(() => page.locator('[data-loop-video]').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);

    const film = page.locator('video.bb-film');
    await film.scrollIntoViewIfNeeded();
    await expect(film).toHaveAttribute('controls', '');
    const played = await film.evaluate(async (v: HTMLVideoElement) => {
      v.muted = true;
      await v.play();
      await new Promise((done) => v.addEventListener('timeupdate', done, { once: true }));
      return { width: v.videoWidth, height: v.videoHeight };
    });
    expect(played).toEqual({ width: 1600, height: 1000 });
    expect(errors).toEqual([]);
  });

  test('the crew answers in Arabic and English and never runs what a visitor types', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page);
    const diner = page.locator('[data-diner]');
    const bubble = (who: string) => diner.locator(`[data-crew="${who}"] [data-bubble]`);
    const log = diner.getByRole('log');
    const input = page.getByRole('textbox', { name: 'Say something to the crew' });

    // Nothing but spaces says nothing.
    await input.fill('   ');
    await input.press('Enter');
    await page.waitForTimeout(1200);
    await expect(diner.locator('[data-bubble]:visible')).toHaveCount(0);
    await expect(log).toBeEmpty();

    await diner.getByRole('button', { name: 'هلا شباب' }).click();
    await expect(bubble('walter')).toHaveText('هلا شباب');
    await expect(bubble('jesse')).toHaveText('هلا والله! شخبارك؟');

    await input.fill('Gus, where are you?');
    await input.press('Enter');
    await expect(input).toHaveValue('');
    await expect(bubble('gus')).toHaveText('Near the tables.');
    await expect(log).toContainText('You: Gus, where are you?');
    await expect(log).toContainText('Gus: Near the tables.');

    const markup = '<img src=x onerror="window.pwned=1"><b>hi</b>';
    await input.fill(markup);
    await input.press('Enter');
    await expect(bubble('walter')).toHaveText(markup);
    await expect(log).toContainText(markup);
    await expect(diner.locator('[data-bubble] *')).toHaveCount(0);
    await expect(log.locator('img, b')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { pwned?: number }).pwned)).toBeUndefined();
    expect(errors).toEqual([]);
  });

  test('a burst of three messages gets one answer, to the latest', async ({ page }) => {
    await open(page);
    const diner = page.locator('[data-diner]');
    await diner.locator('form').evaluate((form: HTMLFormElement) => {
      for (const line of ['hello', 'ready?', 'Hank, where are you?']) {
        form.querySelector('input')!.value = line;
        form.requestSubmit();
      }
    });
    await expect(diner.locator('[data-crew="hank"] [data-bubble]')).toHaveText('Near the tables.');
    await page.waitForTimeout(1500);
    await expect(diner.locator('[data-crew]:not([data-crew="walter"]) [data-bubble]:visible')).toHaveCount(1);
    await expect(diner.getByRole('log').locator('span')).toHaveText([
      'You: hello',
      'You: ready?',
      'You: Hank, where are you?',
      'Hank: Near the tables.',
    ]);
  });

  test('lighting the fuse finishes every step and blows up all four screens', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page);
    const fuse = page.locator('[data-fuse]');
    await fuse.getByRole('button', { name: 'Light the fuse' }).click();
    await expect(fuse).toHaveClass(/is-lit/);
    await expect(fuse.locator('[data-step].is-done')).not.toHaveCount(5);
    await expect(fuse).toHaveClass(/is-blown/, { timeout: 15_000 });
    await expect(fuse.locator('[data-step].is-done')).toHaveCount(5);
    await expect(fuse.locator('[data-clock]')).toHaveText('0.0');
    const flames = fuse.locator('.bb-screens .bb-flame');
    await expect(flames).toHaveCount(4);
    for (const flame of await flames.all()) await expect(flame).toHaveCSS('opacity', '1');
    expect(errors).toEqual([]);
  });

  test('under reduced motion the fuse jumps to the end', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const after = await page.locator('[data-fuse]').evaluate((fuse) => {
      fuse.querySelector<HTMLButtonElement>('[data-light]')!.click();
      return {
        blown: fuse.classList.contains('is-blown'),
        done: fuse.querySelectorAll('[data-step].is-done').length,
        clock: fuse.querySelector('[data-clock]')!.textContent,
      };
    });
    expect(after).toEqual({ blown: true, done: 5, clock: '0.0' });
  });

  test('the Bad Blood roster switches all eight characters by click and keyboard, and all seven arenas load', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page);
    const roster = page.locator('[data-roster]');
    const tabs = roster.getByRole('tab');
    await expect(tabs).toHaveCount(8);
    await expect(roster.getByRole('tabpanel')).toHaveCount(1);
    await expect(roster.getByRole('tabpanel')).toContainText('Remote Reaction');

    await roster.getByRole('tab', { name: 'Saul' }).click();
    await expect(roster.getByRole('tabpanel')).toContainText('Fine Print');
    await expect(roster.getByRole('tabpanel')).toContainText('18s');
    await expect(roster.getByRole('tabpanel')).toContainText('3 uses');

    await page.keyboard.press('ArrowRight');
    await expect(roster.getByRole('tab', { name: 'Tuco' })).toBeFocused();
    await expect(roster.getByRole('tabpanel')).toContainText('Blowout');

    await page.keyboard.press('Home');
    await expect(roster.getByRole('tab', { name: 'Walter' })).toBeFocused();
    await expect(roster.getByRole('tabpanel')).toContainText('Remote Reaction');

    const arenas = page.locator('.bb-arena img');
    await expect(arenas).toHaveCount(7);
    for (const img of await arenas.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }
    expect(errors).toEqual([]);
  });

  test('six pictures open in the viewer, step with the arrows and return focus', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page);
    const gallery = page.getByTestId('bombing-bad-gallery');
    await gallery.scrollIntoViewIfNeeded();
    const links = gallery.getByRole('link', { name: /Enlarge screenshot/ });
    await expect(links).toHaveCount(6);
    for (const img of await gallery.locator('.bb-shots img').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }

    await links.first().click();
    const dialog = gallery.getByRole('dialog', { name: 'Screenshot viewer' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('1 / 6');
    await expect.poll(() => dialog.locator('img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(1000);
    await dialog.getByRole('button', { name: 'Next screenshot' }).click();
    await expect(dialog).toContainText('2 / 6');
    await page.keyboard.press('ArrowRight');
    await expect(dialog).toContainText('3 / 6');
    await page.keyboard.press('ArrowLeft');
    await expect(dialog).toContainText('2 / 6');
    await dialog.getByRole('button', { name: 'Previous screenshot' }).click();
    await expect(dialog).toContainText('1 / 6');
    await page.keyboard.press('ArrowLeft');
    await expect(dialog).toContainText('6 / 6');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(links.nth(5)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('has one h1, ordered headings and no serious axe violation in either theme', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await expect(page.locator('h1')).toHaveCount(1);
    const levels = await page.locator('main :is(h1, h2, h3, h4, h5, h6)').evaluateAll((all) => all.map((h) => Number(h.tagName[1])));
    expect(levels[0]).toBe(1);
    levels.forEach((level, i) => expect(level, `heading ${i} of ${levels.join(' ')}`).toBeLessThanOrEqual((levels[i - 1] ?? 0) + 1));

    for (const [theme, background] of [['dark', 'rgb(21, 22, 28)'], ['light', 'rgb(241, 245, 245)']] as const) {
      await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
      await expect(page.locator('main')).toHaveCSS('background-color', background);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${theme}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
    }
  });

  test('never scrolls sideways from 320 to 1920 px', async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
  });

  test('reads in full without JavaScript and still leads to the game', async ({ browser, baseURL, isMobile, viewport }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport,
      isMobile,
      hasTouch: isMobile,
      ...(baseURL ? { baseURL } : {}),
    });
    await stubGame(context);
    const page = await context.newPage();
    await page.goto(ROUTE);

    await expect(page.getByRole('heading', { level: 1, name: /Bombing\s*Bad/ })).toBeVisible();
    for (const name of ['Three of us, one theme', 'The waiting room is a restaurant', 'Classic rules, or Bad Blood', 'One bomb, four screens', 'Watch a match', 'Where it stands']) {
      await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
    }
    await expect(page.getByText('Bader Alafoo led the team')).toBeVisible();
    await expect(page.getByText('You press Space')).toBeAttached();
    await expect(page.locator('[data-roster] [data-panel]')).toHaveCount(8);
    await expect(page.locator('[data-roster] .bb-roster__tabs')).toBeHidden();
    // Text selectors skip <noscript>, so it is asked for by element.
    await expect(page.locator('[data-diner] noscript p')).toBeVisible();
    await expect(page.locator('[data-diner] noscript p')).toContainText('The chat needs JavaScript.');
    await expect(page.locator('[data-loop-toggle]')).toBeHidden();
    await expect(page.locator('[data-light]')).toBeHidden();
    await expect(page.locator('video.bb-film')).toBeVisible();
    await expect(page.getByTestId('bombing-bad-gallery').locator('.bb-shots img')).toHaveCount(6);
    await expect(page.locator('main [data-play]')).toHaveAttribute('href', GAME);
    if (!isMobile) {
      await page.getByRole('link', { name: 'Play now' }).click();
      await expect(page).toHaveURL(GAME);
    }
    await context.close();
  });

  test('is the last of the featured films, and leads on to The Other Me', async ({ page }) => {
    await page.goto('work/');
    const link = page.getByRole('link', { name: 'Bombing Bad', exact: true });
    await expect(link).toHaveAttribute('href', /\/work\/bombing-bad\/$/);
    await expect(page.getByRole('region', { name: 'Other projects' }).locator('[data-entry="bombing-bad"]')).toHaveCount(0);
    await page.goto(ROUTE);
    await page.getByRole('navigation', { name: 'More projects' }).getByRole('link', { name: 'Next: The Other Me' }).click();
    await expect(page).toHaveURL(/\/work\/the-other-me\/$/);
  });
});
