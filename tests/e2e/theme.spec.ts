import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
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
