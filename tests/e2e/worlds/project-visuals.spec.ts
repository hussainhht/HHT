import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('net-cat sample transcript can be reached by keyboard', async ({ page }) => {
  await page.goto('work/net-cat/');
  const preview = page.getByRole('region', { name: 'Sample room transcript' });
  await page.getByRole('link', { name: /Try the chat/ }).press('Tab');
  await expect(preview).toBeFocused();
  const scan = await new AxeBuilder({ page }).include('main').analyze();
  expect(scan.violations.filter(v => ['critical', 'serious'].includes(v.impact ?? ''))).toEqual([]);
});

test('HHT.js examples open independently and return keyboard focus', async ({ page }) => {
  await page.goto('work/hht-js/');
  const examples = page.locator('main a[data-shot]');
  await expect(examples).toHaveCount(3);
  for (const link of await examples.all()) {
    await link.press('Enter');
    const viewer = page.getByRole('dialog', { name: 'Screenshot viewer' });
    await expect(viewer).toBeVisible();
    await expect.poll(() => viewer.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(link).toBeFocused();
  }
});

test('the optimizer opens with the solved sample even without JavaScript', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL: baseURL!, javaScriptEnabled: false });
  try {
    await page.goto('work/tetris-optimizer/');
    const cells = page.locator('.to-sample__board span');
    await expect(cells).toHaveCount(25);
    for (const piece of ['A', 'B', 'C', 'D']) {
      await expect(cells.filter({ hasText: piece })).toHaveCount(4);
    }
  } finally {
    await page.close();
  }
});
