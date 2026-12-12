import { expect, test } from '@playwright/test';
import { BASE as base, ROUTES } from './routes';

/**
 * Every internal link must carry the configured base (BASE_PATH) and resolve.
 * Run against the subpath build with: npm run test:e2e:subpath
 */
const PENDING = [/\/cv\/Hussain-Ali-Hassan-CV\.pdf$/];

test.describe(`base path "${base || '/'}"`, () => {
  test.skip(({ isMobile }) => isMobile, 'desktop project only');

  test('internal links carry the base and resolve', async ({ page, request }) => {
    test.setTimeout(120_000);
    const seen = new Set<string>();
    const failures: string[] = [];
    for (const route of ROUTES) {
      await page.goto(route);
      // Wait for the retired Playground page to redirect before inspecting the document.
      if (route === 'playground/') await expect(page).toHaveURL(/\/work\/$/);
      const hrefs = await page.$$eval('a[href], link[href], img[src], script[src]', (els) =>
        els.map((e) => e.getAttribute('href') ?? e.getAttribute('src') ?? ''),
      );
      for (const h of hrefs) {
        if (!h.startsWith('/') || h.startsWith('//')) continue;
        if (base && !(h === base || h.startsWith(`${base}/`))) failures.push(`/${route}: ${h} lacks base`);
        const path = h.split('#')[0] ?? h;
        if (seen.has(path) || PENDING.some((re) => re.test(path))) continue;
        seen.add(path);
        const res = await request.get(path);
        if (res.status() >= 400) failures.push(`/${route}: ${path} → ${res.status()}`);
      }
    }
    expect(seen.size).toBeGreaterThan(10);
    expect(failures).toEqual([]);
  });
});
