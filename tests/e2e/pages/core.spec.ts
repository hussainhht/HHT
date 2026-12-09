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
    await expect(work.getByRole('article')).toHaveCount(4);
    await expect(work.getByRole('article').getByRole('img')).toHaveCount(4);
    await expect(work.getByRole('link', { name: /^Read the case study for/ })).toHaveCount(4);
    await expect(work.getByRole('link', { name: /^Open live demo for/ })).toHaveCount(2);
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
  test('filters 27 projects, syncs URL query, restores on reload and clears cleanly', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('work/');

    const items = page.locator('#catalog-list [data-filter-item]');
    await expect(items).toHaveCount(27);
    const count = page.locator('[data-filters-count]');
    await expect(count).toHaveText('27 of 27 projects');
    await expect(count).toHaveAttribute('aria-live', 'polite');

    // Filter by Rust (language)
    const rustBtn = page.locator('.fchip[data-key="language"][data-value="rust"]');
    await rustBtn.click();
    await expect(rustBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(count).toHaveText('1 of 27 projects');
    await expect(page).toHaveURL(/\?language=rust$/);
    await expect(page.locator('#catalog-list [data-filter-item]:visible')).toHaveCount(1);

    // Clear restores all 27 projects
    await page.locator('[data-filters-clear]').click();
    await expect(count).toHaveText('27 of 27 projects');
    await expect(page).toHaveURL(/\/work\/?$/);

    // Direct URL query hydrates filter state
    await page.goto('work/?language=go&team=solo');
    const visibleCount = await page.locator('#catalog-list [data-filter-item]:visible').count();
    expect(visibleCount).toBeGreaterThan(0);
    expect(visibleCount).toBeLessThan(27);
    await expect(page.locator('.fchip[data-key="language"][data-value="go"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.fchip[data-key="team"][data-value="solo"]')).toHaveAttribute('aria-pressed', 'true');

    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test('renders full 27-project catalog and the static room entrance when JavaScript is disabled', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    const home = baseURL ?? 'http://localhost:4321/';

    await page.goto(`${home}work/`);
    await expect(page.locator('#catalog-list [data-filter-item]')).toHaveCount(27);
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
    { path: 'playground/', heading: /Playground/i },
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

  test('achievements hides empty kinds, playground has 8 cards, contact has no form or phone', async ({ page }) => {
    await page.goto('achievements/');
    const achText = await page.locator('main').innerText();
    expect(achText).not.toMatch(/certifications/i);
    expect(achText).not.toMatch(/volunteering/i);
    await expect(page.locator('.ach-group')).toHaveCount(4);

    await page.goto('playground/');
    await expect(page.locator('.lab__item')).toHaveCount(8);

    await page.goto('contact/');
    await expect(page.locator('form')).toHaveCount(0);
    await expect(page.locator('main a[href="mailto:h.anwdry@gmail.com"]').first()).toBeVisible();
    const contactText = await page.locator('main').innerText();
    expect(contactText).not.toMatch(/\+973/);
  });

  for (const p of ['', 'work/', 'about/', 'achievements/', 'playground/', 'contact/']) {
    test(`passes axe-core serious/critical checks on /${p} (desktop)`, async ({ page, isMobile }) => {
      test.skip(isMobile, 'Run axe audit once on desktop viewport');
      await page.goto(p);
      const results = await new AxeBuilder({ page }).analyze();
      const severe = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(severe, `Axe violations on /${p}: ${JSON.stringify(severe.map((s) => s.id))}`).toEqual([]);
    });
  }
});
