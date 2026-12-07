import { expect, test } from '@playwright/test';
import { label, ROUTES } from './routes';

const WIDTHS = [360, 390, 768, 1024, 1440, 1920];

test.describe('layout: no horizontal overflow', () => {
  // Viewport is set explicitly, so one project is enough.
  test.skip(({ isMobile }) => isMobile, 'runs once in the desktop project');
  test.use({ reducedMotion: 'reduce' });

  for (const route of ROUTES) {
    test(label(route), async ({ page }) => {
      test.setTimeout(120_000); // six full page loads per route; heavy worlds exceed the 45 s default under parallel load
      const failures: string[] = [];
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        const { scroll, client, offenders } = await page.evaluate(() => {
          const client = document.documentElement.clientWidth;
          const offenders: string[] = [];
          for (const el of document.querySelectorAll<HTMLElement>('body *')) {
            if (el.closest('svg, dialog, [data-scroll-x]') && el.tagName.toLowerCase() !== 'svg') continue;
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.right > client + 1 && getComputedStyle(el).position !== 'fixed') {
              // only count if no ancestor clips it
              let clipped = false;
              for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
                const o = getComputedStyle(p).overflowX;
                if (o === 'hidden' || o === 'clip' || o === 'auto' || o === 'scroll') {
                  clipped = true;
                  break;
                }
              }
              if (!clipped) offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`);
            }
          }
          return { scroll: document.documentElement.scrollWidth, client, offenders: offenders.slice(0, 5) };
        });
        if (scroll > client + 1 || offenders.length) failures.push(`${width}px: scrollWidth ${scroll} > ${client} ${offenders.join(', ')}`);
      }
      expect(failures).toEqual([]);
    });
  }
});
