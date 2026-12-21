import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/guidely/';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => {
    if (/ViewTransition opt-in disabled/i.test(e.message)) return;
    errors.push(e.message);
  });
  return errors;
}

test.describe('Guidely project page', () => {
  test('introduces Guidely honestly with disclosures, links, and concise copy', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: 'Guidely' })).toBeVisible();
    const repo = 'https://github.com/hussainhht/Guidely';
    const demo = 'https://hussainhht.github.io/Guidely/';
    await expect(page.getByRole('link', { name: 'Open offline demo' })).toHaveAttribute('href', demo);
    await expect(page.getByRole('link', { name: 'GitHub Pages offline demo' })).toHaveAttribute('href', demo);
    for (const href of [
      demo,
      repo,
      `${repo}/tree/master/docs`,
      `${repo}/blob/master/AUDIT_READINESS_REPORT.md`,
      `${repo}/blob/master/INDEX_MANAGEMENT_REPORT.md`,
      `${repo}/blob/master/docs/PHASE_05_BENCHMARK_RESULTS.md`,
    ]) {
      await expect(page.locator(`main a[href="${href}"]`).first()).toBeVisible();
    }

    const text = await page.locator('main').innerText();
    expect(text).not.toMatch(/Meridian Works/i);
    expect(text).not.toMatch(/Simplified browser model/i);
    expect(text).not.toMatch(/No public repository/i);
    expect(text).not.toMatch(/GU-\d\d/);
    expect(text).toContain('Dr. Hussain AI Technologies');
    expect(text).toMatch(/100% synthetic/i);
    expect(text).toMatch(/pretrained models/i);
    expect(text).toMatch(/missed/i);
    expect(text).toContain('91.7%');
    expect(text).toContain('386');
    expect(errors).toEqual([]);
  });

  test('architecture lists the verified pipeline stages in order', async ({ page }) => {
    await page.goto(ROUTE);
    const steps = page.getByTestId('guidely-architecture').getByRole('heading', { level: 3 });
    await expect(steps).toHaveText([
      'Workspace UI',
      'API & contracts',
      'Manifest & indexer',
      'Vector & snapshot store',
      'Hybrid retrieval',
      'Answer generation',
      'Quote validator',
      'Cited answer',
    ]);
  });

  test('retrieval effort presets and benchmark views switch interactively', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const pipeline = page.getByTestId('guidely-pipeline');
    await expect(pipeline).toContainText('89.4% (118 / 132)');

    await pipeline.getByRole('tab', { name: 'Low' }).click();
    await expect(pipeline).toContainText('0.42 ms median CPU');

    await pipeline.getByRole('tab', { name: 'High', exact: true }).click();
    await expect(pipeline).toContainText('91.7% (121 / 132)');

    await pipeline.getByRole('tab', { name: 'X-High' }).click();
    await expect(pipeline).toContainText('Cloud query (opt-in)');

    const benchmarks = page.getByTestId('guidely-benchmarks');
    await expect(benchmarks).toContainText('91.7%');
    await benchmarks.getByRole('tab', { name: /MRR@5/ }).click();
    await expect(benchmarks).toContainText('MRR 0.8557');
    await benchmarks.getByRole('tab', { name: /CPU Latency/ }).click();
    await expect(benchmarks).toContainText('0.42 ms');
    expect(errors).toEqual([]);
  });

  test('every screenshot renders, stays rendered, and enlarges', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const gallery = page.getByTestId('guidely-gallery');
    await gallery.scrollIntoViewIfNeeded();
    const thumbs = gallery.locator('.gd-shot img');
    await expect(thumbs).toHaveCount(6);
    for (const img of await thumbs.all()) {
      await expect(img).toBeVisible();
      expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }

    const links = gallery.getByRole('link', { name: /Enlarge screenshot:/ });
    await links.first().click();
    const dialog = gallery.getByRole('dialog');
    await expect(dialog).toBeVisible();
    for (let n = 1; n <= 6; n++) {
      await expect(dialog).toContainText(`${n} / 6`);
      await expect
        .poll(() => dialog.locator('img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth))
        .toBeGreaterThan(0);
      if (n < 6) await dialog.getByRole('button', { name: 'Next screenshot' }).click();
    }
    await page.keyboard.press('ArrowLeft');
    await expect(dialog).toContainText('5 / 6');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(links.nth(4)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('navigates cleanly from homepage Selected Work to /work/guidely/', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('', { waitUntil: 'networkidle' });

    const guidelyDemo = page.getByRole('link', { name: /Open live demo for Guidely/i });
    await expect(guidelyDemo).toHaveAttribute('href', 'https://hussainhht.github.io/Guidely/');

    const guidelyLink = page.getByRole('link', { name: /Read the case study for Guidely/i });
    await expect(guidelyLink).toBeVisible();
    await Promise.all([page.waitForURL(/\/work\/guidely\/?$/), guidelyLink.click()]);
    await expect(page.getByRole('heading', { level: 1, name: 'Guidely' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  for (const vp of [
    { name: 'mobile', width: 390, height: 844 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1440, height: 900 },
  ]) {
    test(`has zero horizontal overflow and zero serious axe violations at ${vp.name} (${vp.width}px)`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(ROUTE, { waitUntil: 'networkidle' });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `Horizontal overflow at ${vp.width}px`).toBeLessThanOrEqual(0);

      const axe = await new AxeBuilder({ page }).include('main').analyze();
      const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
        `Axe violations at ${vp.width}px`,
      ).toEqual([]);
    });
  }

  test('remains readable with JavaScript disabled', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, ...(baseURL ? { baseURL } : {}) });
    const page = await context.newPage();
    await page.goto(ROUTE);
    await expect(page.getByRole('heading', { level: 1, name: 'Guidely' })).toBeVisible();
    await expect(page.getByTestId('guidely-architecture')).toBeVisible();
    await expect(page.getByTestId('guidely-pipeline')).toBeVisible();
    await expect(page.getByTestId('guidely-gallery').locator('.gd-shot img')).toHaveCount(6);
    await expect(page.getByTestId('guidely-benchmarks')).toBeVisible();
    await context.close();
  });
});
