import { expect, test } from '@playwright/test';

const NAV = [
  { label: 'Home', path: '' },
  { label: 'Projects', path: 'work/' },
  { label: 'About', path: 'about/' },
  { label: 'Achievements', path: 'achievements/' },
  { label: 'Playground', path: 'playground/' },
  { label: 'Contact', path: 'contact/' },
];

test.describe('desktop navigation', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  for (const item of NAV) {
    test(`"${item.label}" is the only current item on /${item.path}`, async ({ page }) => {
      await page.goto(item.path);
      const nav = page.getByRole('navigation', { name: 'Primary', exact: true });
      await expect(nav).toBeVisible();
      const current = nav.locator('a[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText(item.label);
    });
  }

  test('section stays active on project pages', async ({ page }) => {
    await page.goto('work/');
    const first = page.locator('#catalog-list a').first();
    const href = await first.getAttribute('href');
    test.skip(!href || /^https?:/.test(href), 'no in-site project page');
    await first.click();
    await expect(page.getByRole('navigation', { name: 'Primary', exact: true }).locator('a[aria-current="page"]')).toHaveText('Projects');
    await expect(page.getByText('Exit to index').first()).toBeVisible();
  });

  test('résumé button downloads the public CV path', async ({ page }) => {
    await page.goto('');
    const cv = page.locator('header a[download]');
    await expect(cv).toHaveAttribute('href', /\/cv\/Hussain-Ali-Hassan-CV\.pdf$/);
  });
});

test.describe('mobile menu', () => {
  test.skip(({ isMobile }) => !isMobile, 'mobile only');

  test('opens, traps focus, closes on Esc and restores focus', async ({ page }) => {
    await page.goto('about/');
    const trigger = page.locator('[data-menu-open]');
    const dialog = page.locator('#site-menu');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(dialog).toBeHidden();

    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('html')).toHaveClass(/is-locked/);
    await expect(dialog.locator('a[aria-current="page"]')).toContainText('About');
    await expect(dialog.locator('a[aria-current="page"]')).toBeFocused();

    // Focus never leaves the sheet, forwards or backwards.
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('#site-menu'))).toBe(true);
    }
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('#site-menu'))).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('html')).not.toHaveClass(/is-locked/);
    await expect(trigger).toBeFocused();
  });

  test('close button closes; links navigate', async ({ page }) => {
    await page.goto('');
    await page.locator('[data-menu-open]').click();
    await page.locator('[data-menu-close]').click();
    await expect(page.locator('#site-menu')).toBeHidden();
    await page.locator('[data-menu-open]').click();
    await page.locator('#site-menu').getByRole('link', { name: /Contact/ }).click();
    await expect(page).toHaveURL(/\/contact\/$/);
    await expect(page.locator('#site-menu')).toBeHidden();
  });
});

test.describe('keyboard', () => {
  test('skip link is the first tab stop and moves focus to main', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'chromium only');
    await page.goto('work/');
    await page.keyboard.press('Tab');
    const skip = page.locator('.skip-link');
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    await expect(page.locator('main#main')).toBeFocused();
  });

  test('skip link is offscreen until focused', async ({ page }) => {
    await page.goto('');
    const box = await page.locator('.skip-link').boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(0);
  });
});
