import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const FILMS = ['spatial-network', 'devil-patrick', 'grid-dominion', 'guidely', 'procurely', 'bombing-bad'];
const reel = (page: Page) => page.locator('[data-reel]');
const laidOut = (page: Page, layout: string | RegExp) => expect(reel(page)).toHaveAttribute('data-layout', layout);

/** Scrolls to where film k (1-based) rests, 0 being the overview. */
const rest = (page: Page, k: number) =>
  page.evaluate((n) => {
    const height = document.querySelector('[data-stage]')!.clientHeight;
    scrollTo({ top: n ? (0.2 + n * 0.85 + (n - 1) * 0.55) * height : 0, behavior: 'instant' });
  }, k);

/** What each film shows of itself, in px along the wall, read from where the next one starts. */
const openings = (page: Page) =>
  page.evaluate(() => {
    const stage = document.querySelector('[data-stage]')!.getBoundingClientRect();
    const wide = document.querySelector<HTMLElement>('[data-reel]')!.dataset.layout === 'row';
    const starts = Array.from(document.querySelectorAll('[data-pane]'), (el) => {
      const box = el.getBoundingClientRect();
      return wide ? box.left - stage.left : box.top - stage.top;
    });
    return starts.map((at, i) => (starts[i + 1] ?? (wide ? stage.width : stage.height)) - at);
  });

test.describe('Projects: the films', () => {
  test('the overview shares the wall equally and every name is on the first screen', async ({ page }) => {
    await page.goto('work/');
    await laidOut(page, /row|column/);
    const sizes = await openings(page);
    expect(sizes).toHaveLength(FILMS.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThan(6);
    for (const id of FILMS) await expect(page.locator(`#${id} [data-tag]`)).toBeInViewport();
  });

  test('scrolling opens the films in turn, with text and links for the one on show', async ({ page }) => {
    await page.goto('work/');
    await laidOut(page, /row|column/);
    for (const [i, id] of FILMS.entries()) {
      await rest(page, i + 1);
      const film = page.locator(`#${id}`);
      await expect(film).toHaveClass(/is-on/);
      await expect(page.locator('.film.is-on')).toHaveCount(1);
      await expect.poll(async () => { const s = await openings(page); return s.indexOf(Math.max(...s)); }).toBe(i);
      const name = film.getByRole('heading', { level: 3 });
      await expect(name).toBeInViewport({ ratio: 0.9 });
      await expect(film.getByRole('link', { name: /Read the case study/ })).toBeInViewport({ ratio: 0.9 });
    }
  });

  test('the open picture is shown whole and its text fits the wall', async ({ page, isMobile }) => {
    await page.goto('work/');
    await laidOut(page, /row|column/);
    await rest(page, 2);
    await expect(page.locator('#devil-patrick')).toHaveClass(/is-on/);
    // is-on switches halfway through the animated opening, before the text has reached its resting position.
    // Wait for the closed openings to return to equal slivers, then measure the fully open film.
    await expect.poll(async () => {
      // The last opening lacks the trailing seam included in all the others.
      const closed = (await openings(page)).slice(0, -1).filter((_, i) => i !== 1);
      return Math.max(...closed) - Math.min(...closed);
    }).toBeLessThan(2);
    const { lens, card, stage } = await page.evaluate(() => {
      const box = (q: string) => { const { left, right, top, bottom, width } = document.querySelector(q)!.getBoundingClientRect(); return { left, right, top, bottom, width }; };
      return { lens: box('#devil-patrick [data-lens]'), card: box('#devil-patrick [data-card]'), stage: box('[data-stage]') };
    });
    // Side by side the opening is as wide as the picture; stacked, the picture runs from edge to edge.
    if (isMobile) expect(lens.width).toBeCloseTo(stage.width, 0);
    else await expect.poll(async () => Math.abs((await openings(page))[1]! - lens.width)).toBeLessThan(24);
    expect(card.bottom).toBeLessThanOrEqual(stage.bottom + 1);
  });

  test('a closed film comes into the light when clicked, the open one leads to its case study', async ({ page, isMobile }) => {
    test.skip(isMobile, 'pointer behaviour');
    await page.goto('work/');
    await laidOut(page, 'row');
    await page.waitForTimeout(1800); // the wall opens once on arrival
    const { width, height } = page.viewportSize()!;
    const before = await openings(page);
    // The third of six openings lies just left of the middle of the wall.
    await page.mouse.move(width * 0.42, height * 0.4);
    await page.mouse.move(width * 0.42 + 6, height * 0.4);
    await expect.poll(async () => (await openings(page))[2]!).toBeGreaterThan(before[2]! + 40);
    await page.mouse.click(width * 0.42, height * 0.4);
    await expect(page.locator('#grid-dominion')).toHaveClass(/is-on/);
    await expect(page).toHaveURL(/\/work\/$/);
    await expect.poll(async () => (await openings(page))[2]!).toBeGreaterThan(width * 0.6);
    await page.mouse.click(width * 0.5, height * 0.4);
    await expect(page).toHaveURL(/\/work\/grid-dominion\/$/);
  });

  test('the keyboard walks the films', async ({ page }) => {
    await page.goto('work/');
    await laidOut(page, /row|column/);
    const link = page.locator('#guidely').getByRole('link', { name: 'Guidely', exact: true });
    await link.focus();
    await expect(page.locator('#guidely')).toHaveClass(/is-on/);
    await expect(link).toBeInViewport();
  });

  test('a link to a project lands on its film, and Back returns to it', async ({ page }) => {
    await page.goto('work/#guidely');
    const film = page.locator('#guidely');
    await expect(film).toHaveClass(/is-on/);
    await film.getByRole('link', { name: /Read the case study/ }).click();
    await expect(page).toHaveURL(/\/work\/guidely\/$/);
    await page.goBack();
    await expect(film).toHaveClass(/is-on/);
    await page.reload();
    await expect(film).toHaveClass(/is-on/);
  });

  test('a name under the overview brings its film into the light', async ({ page }) => {
    await page.goto('work/');
    await laidOut(page, /row|column/);
    await page.locator('#devil-patrick [data-tag]').click();
    await expect(page.locator('#devil-patrick')).toHaveClass(/is-on/);
  });

  test('films play muted, only where they are seen, and can be paused', async ({ page }) => {
    await page.goto('work/');
    await laidOut(page, /row|column/);
    const playing = () => page.locator('[data-reel] video').evaluateAll((all) => (all as HTMLVideoElement[]).filter((v) => !v.paused).length);
    await expect.poll(playing).toBe(FILMS.length);
    expect(await page.locator('[data-reel] video').evaluateAll((all) => (all as HTMLVideoElement[]).every((v) => v.muted))).toBe(true);
    await rest(page, 3);
    await expect.poll(playing).toBe(1);
    const pause = page.getByRole('button', { name: 'Pause films' });
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(playing).toBe(0);
    await pause.click();
    await rest(page, 3);
    await expect.poll(playing).toBe(1);
    await page.locator('#archive-heading').scrollIntoViewIfNeeded();
    await expect.poll(playing).toBe(0);
  });

  test('the toolbar leaves with the overview and returns on the way up', async ({ page }) => {
    await page.goto('work/');
    await laidOut(page, /row|column/);
    const search = page.getByRole('searchbox', { name: 'Search projects' });
    await expect(search).toBeInViewport({ ratio: 1 });
    await rest(page, 2);
    const bottom = () => page.locator('[data-bar]').evaluate((el) => el.getBoundingClientRect().bottom);
    const header = await page.locator('[data-stage]').evaluate((el) => el.getBoundingClientRect().top);
    await expect.poll(bottom).toBeLessThanOrEqual(header + 1);
    await page.evaluate(() => scrollBy({ top: -40, behavior: 'instant' }));
    await expect.poll(bottom).toBeGreaterThan(header + 50);
  });

  test('a filter turns the wall into a plain list of results, and back', async ({ page }) => {
    await page.goto('work/');
    await laidOut(page, /row|column/);
    const search = page.getByRole('searchbox', { name: 'Search projects' });
    await search.fill('rust');
    await laidOut(page, 'static');
    await expect(page.locator('#grid-dominion').getByRole('heading', { level: 3 })).toBeInViewport();
    await expect(page.locator('#spatial-network')).toBeHidden();
    await search.fill('');
    await laidOut(page, /row|column/);
    await expect(page.locator('#spatial-network [data-tag]')).toBeInViewport();
  });
});

test.describe('Projects: the index', () => {
  test('pointing at an entry shows its picture, and scrolling turns the pictures too', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the frame belongs to wide screens');
    await page.goto('work/');
    await laidOut(page, 'row');
    const [first, second] = [page.locator('[data-entry="the-other-me"]'), page.locator('[data-entry="lem-in-3d"]')];
    await page.locator('#other-heading').evaluate((el) => scrollBy({ top: el.getBoundingClientRect().top - 160, behavior: 'instant' }));
    await expect(first).toHaveClass(/is-lit/);
    await expect(page.locator('[data-shot="the-other-me"] img')).toBeInViewport();
    await second.getByRole('link', { name: 'Lem-in 3D', exact: true }).hover();
    await expect(second).toHaveClass(/is-lit/);
    await expect(first).not.toHaveClass(/is-lit/);
    await expect(page.locator('[data-shot="lem-in-3d"]')).toHaveCSS('visibility', 'visible');
    // Scrolling past every entry never leaves the frame empty.
    const empty = await page.evaluate(async () => {
      let missing = 0;
      const shelf = document.querySelector('#archive-heading')!.closest<HTMLElement>('[data-shelf]')!;
      const from = shelf.offsetTop;
      scrollTo({ top: from, behavior: 'instant' });
      while (!shelf.querySelector('.frame__shot.is-lit')) await new Promise((done) => setTimeout(done, 50));
      for (let y = from; y < from + shelf.offsetHeight - innerHeight * 0.5; y += 180) {
        scrollTo({ top: y, behavior: 'instant' });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        if (shelf.querySelectorAll('.frame__shot.is-lit').length !== 1) missing++;
      }
      return missing;
    });
    expect(empty).toBe(0);
  });

  test('on small screens every pictured entry carries its own picture', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'wide screens use the frame');
    await page.goto('work/');
    const picture = page.locator('[data-entry="linearlab"] img');
    await picture.scrollIntoViewIfNeeded();
    await expect(picture).toBeInViewport();
    await expect(picture).toHaveAttribute('alt', /\w{3}/);
  });
});

test.describe('Projects: without motion or script', () => {
  test('reduced motion gives a still list of every film', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(`${baseURL}work/`);
    await laidOut(page, 'static');
    await expect(page.locator('#guidely').getByRole('heading', { level: 3 })).toBeVisible();
    await page.waitForTimeout(900);
    await expect(page.locator('video')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pause films' })).toBeHidden();
    await ctx.close();
  });

  test('without JavaScript the films are pictures with working links', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`${baseURL}work/`);
    await expect(page.locator('#spatial-network [data-lens] img')).toBeVisible();
    await expect(page.locator('#guidely').getByRole('link', { name: /Read the case study/ })).toHaveAttribute('href', /\/work\/guidely\/$/);
    await expect(page.getByRole('button', { name: 'Pause films' })).toBeHidden();
    await ctx.close();
  });
});

test.describe('Projects: accessibility (axe)', () => {
  const audit = async (page: Page) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
  };

  test('an open film', async ({ page }) => {
    await page.goto('work/');
    await laidOut(page, /row|column/);
    await rest(page, 4);
    await expect(page.locator('#guidely')).toHaveClass(/is-on/);
    await page.waitForTimeout(900);
    await audit(page);
  });

  test('the index', async ({ page }) => {
    await page.goto('work/#other-heading');
    await expect(page.locator('#other-heading')).toBeInViewport();
    await page.waitForTimeout(600);
    await audit(page);
  });

  test('a filtered list', async ({ page }) => {
    await page.goto('work/?q=forum');
    await laidOut(page, 'static');
    await audit(page);
  });
});
