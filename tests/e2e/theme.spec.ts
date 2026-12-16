import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { label, ROUTES } from './routes';

test.describe('light theme (axe: no serious/critical)', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const route of [...ROUTES, 'this-sheet-does-not-exist/']) {
    test(label(route), async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('hht-theme', 'light'));
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)).toEqual([]);
    });
  }
});

const state = (page: Page) =>
  page.evaluate(() => {
    const d = document.documentElement;
    return { theme: d.dataset.theme, icon: d.dataset.themeIcon, saved: localStorage.getItem('hht-theme') };
  });

const all = (theme: 'dark' | 'light') => ({ theme, icon: theme, saved: theme });

/** Counts same-document view transitions from the first script on. */
const countReveals = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { reveals: number };
    w.reveals = 0;
    const original = document.startViewTransition?.bind(document);
    if (original) document.startViewTransition = (update) => (w.reveals++, original(update));
  });
const reveals = (page: Page) => page.evaluate(() => (window as unknown as { reveals: number }).reveals);

const idle = (page: Page) => expect(page.locator('html')).not.toHaveAttribute('data-theme-switching', /.*/);
const toggle = (page: Page) => page.locator('.hdr [data-theme-toggle]');

test.describe('theme switch', () => {
  test('starts dark without animating, reveals both ways, keeps scroll, focus and width', async ({ page }) => {
    await countReveals(page);
    await page.goto('about/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await reveals(page)).toBe(0);
    await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));

    // Real mouse input: locator.click() scrolls sticky headers "into view" by itself.
    const box = (await toggle(page).boundingBox())!;
    for (const [i, theme] of (['light', 'dark'] as const).entries()) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const during = await page.evaluate(() => ({
        overflow: document.body.getBoundingClientRect().width - document.documentElement.clientWidth,
        y: window.scrollY,
      }));
      expect(during.overflow).toBeLessThanOrEqual(0);
      expect(during.y).toBe(600);
      await idle(page);
      expect(await state(page)).toEqual(all(theme));
      expect(await reveals(page)).toBe(i + 1);
      await expect(toggle(page)).toBeFocused();
      await expect(toggle(page)).toHaveAccessibleName(theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
      expect(await page.evaluate(() => window.scrollY)).toBe(600);
    }
    await expect(page.locator('.theme-rim')).toHaveCount(0);
  });

  test('survives reload, navigation and history without replaying', async ({ page }) => {
    await countReveals(page);
    await page.goto('about/');
    await toggle(page).click();
    await idle(page);
    for (const go of [() => page.reload(), () => page.goto('contact/'), () => page.goBack()]) {
      await go();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#F5F5F5');
      await idle(page);
    }
    await page.reload();
    expect(await reveals(page)).toBe(0);
  });

  test('the saved theme is in place before the body is parsed', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('hht-theme', 'light');
      new MutationObserver((_, observer) => {
        if (!document.body) return;
        (window as unknown as { early?: string | undefined }).early = document.documentElement.dataset.theme;
        observer.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('');
    expect(await page.evaluate(() => (window as unknown as { early?: string }).early)).toBe('light');
  });

  test('a second click mid-reveal reverses it; rapid clicks settle on the last choice', async ({ page }) => {
    await countReveals(page);
    await page.goto('about/');
    const box = (await toggle(page).boundingBox())!;
    const click = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await click();
    await page.waitForFunction(() => document.getAnimations().some((a) => (a.effect as KeyframeEffect)?.pseudoElement === '::view-transition-new(root)'));
    await click();
    expect((await state(page)).saved).toBe('dark');
    await idle(page);
    expect(await state(page)).toEqual(all('dark'));
    expect(await reveals(page)).toBe(1);
    await expect(toggle(page)).toBeFocused();

    for (let i = 0; i < 7; i++) {
      await click();
      await page.waitForTimeout(i * 25);
    }
    await idle(page);
    expect(await state(page)).toEqual(all('light'));
  });

  test('keyboard: Enter and Space toggle and focus stays visible', async ({ page }) => {
    await page.goto('about/');
    await toggle(page).focus();
    for (const [key, theme] of [['Enter', 'light'], ['Space', 'dark']] as const) {
      await page.keyboard.press(key);
      await idle(page);
      expect(await state(page)).toEqual(all(theme));
      await expect(toggle(page)).toBeFocused();
      expect(await toggle(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
    }
  });

  test('mobile menu control switches in place and stays in step with the header', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile only');
    await page.goto('about/');
    await page.locator('[data-menu-open]').click();
    const control = page.locator('#site-menu [data-theme-toggle]');
    await control.click();
    await idle(page);
    expect(await state(page)).toEqual(all('light'));
    await expect(page.locator('#site-menu')).toBeVisible();
    await expect(control).toBeFocused();
    await expect(page.locator('html')).toHaveClass(/is-locked/);
    await expect(toggle(page)).toHaveAttribute('aria-label', 'Switch to dark theme');
  });

  test('another tab follows', async ({ page, context }) => {
    await page.goto('about/');
    const other = await context.newPage();
    await other.goto('contact/');
    await toggle(other).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('without View Transitions the swap is immediate', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(document, 'startViewTransition', { value: undefined }));
    await page.goto('about/');
    await toggle(page).click();
    expect(await state(page)).toEqual(all('light'));
    await idle(page);
  });

  test('project worlds keep their palette; the room stays dark', async ({ page }) => {
    await page.goto('work/spatial-network/');
    const main = () => page.locator('main').evaluate((el) => getComputedStyle(el).backgroundColor + getComputedStyle(el).color);
    const before = await main();
    await toggle(page).click();
    await idle(page);
    expect(await main()).toBe(before);
    await expect(page.locator('.hdr')).toHaveCSS('background-color', 'rgb(245, 245, 245)');
    await page.goto('room/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('swaps at once, no reveal', async ({ page }) => {
      await countReveals(page);
      await page.goto('about/');
      await toggle(page).click();
      expect(await state(page)).toEqual(all('light'));
      expect(await reveals(page)).toBe(0);
    });
  });
});
