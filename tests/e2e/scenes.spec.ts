import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const root = (page: Page) => page.locator('html');
const toggle = (page: Page) => page.locator('.hdr [data-scenes-toggle]');
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('hht-3d'));

/** Everything only a live scene needs. */
const watchScenes = (page: Page): string[] => {
  const got: string[] = [];
  page.on('request', (r) => {
    if (/monument\.bin|\/monument\/light-|rooms\.bin|\/_assets\/(three|scene|planet-scene)[.-]/.test(r.url())) got.push(r.url());
  });
  return got;
};

test.describe('3D switch', () => {
  test('off is remembered, shows pictures and downloads no 3D on any page', async ({ page }) => {
    test.setTimeout(120_000); // three full pages, read to the end
    await page.goto('contact/');
    await expect(toggle(page)).toHaveAccessibleName('3D scenes');
    await expect(toggle(page)).toBeChecked();
    await toggle(page).click();
    await expect(toggle(page)).not.toBeChecked();
    expect(await saved(page)).toBe('off');

    const got = watchScenes(page);
    for (const [route, picture] of [['', '.stop--hero .still:visible img'], ['about/', '.part--hero .still picture:visible img'], ['work/spatial-network/', '#sn-planet-scene [data-scene-poster]']] as const) {
      await page.goto(route);
      await expect(root(page)).toHaveAttribute('data-scenes', 'off');
      await expect(toggle(page)).not.toBeChecked();
      await expect(page.locator(picture).first()).toBeVisible();
      await page.locator('footer').first().scrollIntoViewIfNeeded();
      await page.waitForLoadState('networkidle');
      await expect(page.locator('html.walk, html.seated, canvas')).toHaveCount(0);
    }
    await expect(page.locator('#sn-planet-scene')).toHaveAttribute('data-scene-state', 'off');
    expect(got).toEqual([]);
  });

  test('the planet stops and comes back in place', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Run software WebGL once on desktop');
    await page.goto('work/spatial-network/');
    const scene = page.locator('#sn-planet-scene');
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute('data-scene-state', 'ready', { timeout: 20_000 });
    await toggle(page).click();
    await expect(scene).toHaveAttribute('data-scene-state', 'off');
    await expect(scene.locator('canvas')).toHaveCount(0);
    await toggle(page).click();
    await expect(scene).toHaveAttribute('data-scene-state', 'ready', { timeout: 20_000 });
    expect(await saved(page)).toBeNull();
  });

  for (const [route, flag] of [['?scene=on', 'data-walk'], ['about/?scene=on', 'data-room']] as const) {
    test(`leaves the live scene of ${route} where the reader was`, async ({ page, isMobile }) => {
      test.skip(isMobile, 'Run software WebGL once on desktop');
      test.setTimeout(120_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(route);
      await expect(root(page)).toHaveAttribute(flag, 'live', { timeout: 60_000 });
      const place = page.locator(flag === 'data-walk' ? '#grid-dominion' : '.year:nth-child(6)');
      await place.evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 120, behavior: 'instant' }));
      await page.waitForTimeout(500);
      await toggle(page).evaluate((el: HTMLElement) => el.click()); // the software renderer keeps the page too busy for a real pointer
      await expect(root(page)).not.toHaveAttribute(flag, /./);
      await expect(page.locator('canvas')).toHaveCount(0);
      await expect(place).toBeInViewport();
      expect(errors).toEqual([]);
    });
  }

  test('is hidden when there is nothing to choose', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('');
    await expect(root(page)).toHaveAttribute('data-scenes', 'none');
    await expect(toggle(page)).toBeHidden();
  });

  test('fits the header and the phone menu', async ({ page, isMobile }) => {
    for (const width of isMobile ? [320, 390, 430, 640] : [1080, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('work/null-pointer-forum/');
      expect(await page.evaluate(() => {
        const boxes = [...document.querySelector('.hdr__inner')!.children].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
        return boxes.every((b, i) => b.right <= innerWidth && (!i || b.left >= boxes[i - 1]!.right - 0.5));
      }), `header at ${width}`).toBe(true);
    }
    if (!isMobile) return;
    await page.setViewportSize({ width: 390, height: 800 });
    await page.getByRole('button', { name: 'Menu' }).click();
    const row = page.locator('[data-menu]').getByRole('switch', { name: /3D scenes/ });
    await expect(row).toBeChecked();
    await row.click();
    await expect(row).not.toBeChecked();
    await expect(root(page)).toHaveAttribute('data-scenes', 'off');
    const { violations } = await new AxeBuilder({ page }).include('[data-menu]').analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  });
});
