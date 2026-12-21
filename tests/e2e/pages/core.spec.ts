import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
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
  test('renders the room poster alongside the classic hero and navigates to the room', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hussain');
    await expect(page.locator('.hero__role')).toHaveText('Full-Stack Developer');
    await expect(page.locator('.hero__slogan')).toContainText('Always building. Always evolving.');
    await expect(page.locator('.hero__cta a[download]')).toHaveAttribute('href', /Hussain-Ali-Hassan-CV\.pdf$/);

    // The Orrery is retired; the hero leads into the room through one image link.
    const roomLink = page.getByRole('link', { name: 'Explore the 3D Room' });
    await expect(roomLink).toBeVisible();
    await expect(roomLink.locator('img')).toBeVisible();
    await expect(page.locator('[data-orrery], [data-orrery-card], [data-orrery-toggle], [data-orrery-domain], .orr__node')).toHaveCount(0);

    const work = page.getByRole('region', { name: 'Selected Work' });
    await expect(work.getByRole('article')).toHaveCount(5);
    await expect(work.getByRole('article').getByRole('img')).toHaveCount(5);
    await expect(work.getByRole('link', { name: /^(Read the case study|View Project) for/ })).toHaveCount(5);
    await expect(work.getByRole('link', { name: /^Open live demo for/ })).toHaveCount(3);
    await expect(work.getByRole('list', { name: 'More builds' }).getByRole('listitem')).toHaveCount(8);
    await expect(work).not.toContainText(/pull requests merged by me|time to first playable build|rust unit tests|verified · repo/i);
    await expect(work.getByRole('article', { name: 'Devil Patrick' })).toContainText('built entirely by AI agents');

    // The room link navigates to the static entrance; no 3D starts on the way.
    await Promise.all([page.waitForURL(/\/room\/?$/), roomLink.click()]);
    await expect(page.getByRole('button', { name: 'Enter 3D Experience' })).toBeVisible();
    await page.waitForLoadState('networkidle');

    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test('respects reduced motion with all sections visible', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(baseURL ?? 'http://localhost:4321/');

    await expect(page.locator('#hero-title')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore the 3D Room' })).toBeVisible();
    await expect(page.locator('[data-orrery-toggle]')).toHaveCount(0);
    const titleOpacity = await page.locator('#hero-title').evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(titleOpacity).toBe(1);
    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test.describe('Work catalog filters & URL sync', () => {
  test('open filter panel with active filters passes axe serious/critical checks', async ({ page }) => {
    await page.goto('work/?language=go&team=solo');
    await page.locator('[data-filters-toggle]').click();
    await expect(page.locator('[data-filters-panel]')).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    const severe = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(severe, `Axe violations: ${JSON.stringify(severe.map((s) => s.id))}`).toEqual([]);
  });

  test('compact toolbar: filters hidden until asked for, facets + search sync the URL and clear cleanly', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('work/');

    const items = page.locator('#catalog-list [data-filter-item]');
    await expect(items).toHaveCount(28);
    const count = page.locator('[data-filters-count]');
    await expect(count).toHaveText('28 projects');
    await expect(count).toHaveAttribute('aria-live', 'polite');

    // advanced options are hidden by default
    const toggle = page.locator('[data-filters-toggle]');
    const panel = page.locator('[data-filters-panel]');
    await expect(panel).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    // open, filter by Rust (language); results update live
    await toggle.click();
    await expect(panel).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const rust = page.locator('.fopt__input[data-key="language"][data-value="rust"]');
    await rust.check();
    await expect(count).toHaveText('1 of 28 projects');
    await expect(page).toHaveURL(/\?language=rust$/);
    await expect(page.locator('#catalog-list [data-filter-item]:visible')).toHaveCount(1);
    await expect(page.locator('[data-filters-badge]')).toHaveText('1');

    // contextual counts: options that would yield nothing are unavailable
    await expect(page.locator('.fopt__input[data-key="language"][data-value="go"]')).toBeEnabled();
    await expect(page.locator('.fopt__input[data-key="team"][data-value="team"]')).toBeDisabled();

    // Esc closes the popover and returns focus to the toggle
    await rust.focus();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(toggle).toBeFocused();

    // keyboard open moves focus into the panel (first field on desktop, close button in the phone sheet)
    await page.keyboard.press('Enter');
    await expect(panel).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-filters-panel] .fpanel__body, [data-filters-panel] .fpanel__head')))
      .toBe(true);
    await page.keyboard.press('Escape');
    await expect(toggle).toBeFocused();

    // removable token
    const token = page.getByRole('button', { name: 'Remove filter: Language Rust' });
    await token.click();
    await expect(count).toHaveText('28 projects');
    await expect(page).toHaveURL(/\/work\/?$/);

    // search combines with facets (AND) and syncs ?q=
    await page.locator('[data-filters-search]').fill('forum');
    const forumCount = await page.locator('#catalog-list [data-filter-item]:visible').count();
    expect(forumCount).toBeGreaterThan(0);
    expect(forumCount).toBeLessThan(28);
    await expect(page).toHaveURL(/\?q=forum$/);

    // empty state + reset
    await page.locator('[data-filters-search]').fill('zzzz-no-such-project');
    await expect(count).toHaveText('0 of 28 projects');
    await expect(page.locator('[data-filters-empty]')).toBeVisible();
    await page.locator('[data-filters-reset]').click();
    await expect(count).toHaveText('28 projects');
    await expect(page.locator('[data-filters-search]')).toHaveValue('');

    // direct URL query hydrates filter + search state
    await page.goto('work/?language=go&team=solo');
    const visibleCount = await page.locator('#catalog-list [data-filter-item]:visible').count();
    expect(visibleCount).toBeGreaterThan(0);
    expect(visibleCount).toBeLessThan(28);
    await expect(page.locator('.fopt__input[data-key="language"][data-value="go"]')).toBeChecked();
    await expect(page.locator('.fopt__input[data-key="team"][data-value="solo"]')).toBeChecked();
    await expect(page.getByRole('button', { name: 'Remove filter: Solo / team Solo' })).toBeVisible();
    await page.locator('[data-filters-clear]').click();
    await expect(count).toHaveText('28 projects');

    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test('long option lists can be searched inside the panel', async ({ page }) => {
    await page.goto('work/');
    await page.locator('[data-filters-toggle]').click();
    const tech = page.locator('[data-filter-group="tech"]');
    await tech.locator('[data-group-find]').fill('rea');
    await expect(tech.locator('.fopt:visible')).not.toHaveCount(0);
    for (const label of await tech.locator('.fopt:visible .fopt__label').allTextContents()) {
      expect(label.toLowerCase()).toContain('rea');
    }
    await tech.locator('[data-group-find]').fill('qqqq');
    await expect(tech.locator('[data-group-none]')).toBeVisible();
  });

  test('phones get a bottom sheet with a results button', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('work/');
    // projects start within the first screen and a half
    const top = await page.locator('#catalog-list [data-filter-item]').first().evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeLessThan(844 * 1.5);
    await page.locator('[data-filters-toggle]').click();
    const panel = page.locator('[data-filters-panel]');
    await expect(panel).toBeVisible();
    expect(await panel.evaluate((d) => d.matches(':modal'))).toBe(true);
    await page.locator('.fopt__input[data-key="team"][data-value="solo"]').check();
    await page.locator('[data-filters-done]').click();
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\?team=solo$/);
    await expect(page.locator('[data-filters-count-inline]')).toHaveText(/^\d+ \/ 28$/);
    await expectNoHorizontalOverflow(page);
  });

  test('renders full 28-project catalog and the static room entrance when JavaScript is disabled', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    const home = baseURL ?? 'http://localhost:4321/';

    await page.goto(`${home}work/`);
    await expect(page.locator('#catalog-list [data-filter-item]')).toHaveCount(28);
    await expect(page.locator('[data-filters]')).toBeHidden();

    await page.goto(home);
    await expect(page.getByRole('link', { name: 'Explore the 3D Room' })).toBeVisible();
    await expect(page.locator('[data-orrery]')).toHaveCount(0);

    await page.goto(`${home}room/`);
    await expect(page.getByRole('link', { name: 'Back to Classic Portfolio' })).toBeVisible();
    await expect(page.locator('[data-room-content]')).toHaveCount(0);
    await ctx.close();
  });
});

test.describe('Core pages render, layout & accessibility', () => {
  const routes = [
    { path: 'about/', heading: /Crimson Architect/i },
    { path: 'achievements/', heading: /Achievements/i },
    { path: 'contact/', heading: /Contact/i },
    { path: '404/', heading: /Structure\s*not found/i },
  ];

  for (const r of routes) {
    test(`/${r.path} renders cleanly with no overflow or console errors`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(r.path);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(r.heading);
      await expectNoHorizontalOverflow(page);
      expect(errors).toEqual([]);
    });
  }

  test('achievements hides empty kinds, old Playground opens Projects, contact has no form or phone', async ({ page }) => {
    await page.goto('achievements/');
    const achText = await page.locator('main').innerText();
    expect(achText).not.toMatch(/certifications/i);
    expect(achText).not.toMatch(/volunteering/i);
    await expect(page.locator('.ach-group')).toHaveCount(4);

    await page.goto('playground/');
    await expect(page).toHaveURL(/\/work\/$/);
    await expect(page.locator('header a[href$="/playground/"], footer a[href$="/playground/"]')).toHaveCount(0);

    await page.goto('contact/');
    await expect(page.locator('form')).toHaveCount(0);
    await expect(page.locator('main a[href="mailto:h.anwdry@gmail.com"]').first()).toBeVisible();
    const contactText = await page.locator('main').innerText();
    expect(contactText).not.toMatch(/\+973/);
  });

  for (const p of ['', 'work/', 'about/', 'achievements/', 'contact/']) {
    test(`passes axe-core serious/critical checks on /${p} (desktop)`, async ({ page, isMobile }) => {
      test.skip(isMobile, 'Run axe audit once on desktop viewport');
      await page.goto(p);
      const results = await new AxeBuilder({ page }).analyze();
      const severe = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(severe, `Axe violations on /${p}: ${JSON.stringify(severe.map((s) => s.id))}`).toEqual([]);
    });
  }
});
