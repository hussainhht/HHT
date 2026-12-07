import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { label, ROUTES } from './routes';

// Reduced motion: every reveal is in its final state, so contrast is measured on real colours.
test.use({ reducedMotion: 'reduce' });

test.describe('accessibility (axe: no serious/critical)', () => {
  for (const route of [...ROUTES, 'this-sheet-does-not-exist/']) {
    test(label(route), async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      const summary = blocking.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`);
      expect(summary).toEqual([]);
    });
  }

  test('mobile menu sheet', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile only');
    await page.goto('');
    await page.locator('[data-menu-open]').click();
    const results = await new AxeBuilder({ page }).include('#site-menu').analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  });
});
