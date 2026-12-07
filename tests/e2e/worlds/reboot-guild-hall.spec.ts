import { expect, test, type Page } from '@playwright/test';

const PATH = 'work/reboot-guild-hall/';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

test.describe('Reboot Guild Hall world', () => {
  test('renders the synthetic dashboard without console errors', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(PATH);

    await expect(page.getByRole('heading', { level: 1, name: 'Reboot Guild Hall' })).toBeVisible();
    await expect(page.getByText('Sample data · fictional adventurer, no Reboot01 records')).toBeVisible();
    await expect(page.getByRole('img', { name: /Cumulative sample XP over twelve months/ })).toBeVisible();
    await expect(page.getByRole('img', { name: /Audit ring:/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Live app \(Reboot01 sign-in required\)/ })).toHaveAttribute(
      'href',
      'https://hussainali7.netlify.app/',
    );
    await expect(page.getByRole('radio', { name: '12 months' })).toBeChecked();

    expect(errors).toEqual([]);
  });

  test('changes the XP range with the keyboard and updates the live summary', async ({ page }) => {
    await page.goto(PATH);

    const summary = page.locator('[data-gh-summary]');
    await expect(summary).toContainText('12 months');
    await expect(summary).toContainText('peak');

    const last = page.getByRole('radio', { name: '12 months' });
    await last.focus();
    await last.press('ArrowLeft');
    await expect(page.getByRole('radio', { name: '6 months' })).toBeChecked();
    await expect(summary).toContainText('6 months');

    await page.getByRole('radio', { name: '6 months' }).press('ArrowLeft');
    await expect(page.getByRole('radio', { name: '3 months' })).toBeChecked();
    await expect(summary).toContainText('3 months');

    // The accessible table alternative follows the same data.
    await page.locator('[data-gh-demo] summary', { hasText: 'Chart data' }).click();
    const rows = page.locator('[data-gh-table] tr');
    await expect(rows).toHaveCount(3);
    await expect(page.locator('[data-gh-table]')).toContainText('2026');
  });

  test('applies range changes instantly under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(PATH);

    const wrap = page.locator('[data-gh-chart-wrap]');
    const duration = await wrap.evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(Number.parseFloat(duration)).toBeLessThan(0.02);

    const summary = page.locator('[data-gh-summary]');
    await page.getByRole('radio', { name: '12 months' }).focus();
    await page.keyboard.press('ArrowLeft');
    await expect(summary).toContainText('6 months');
    // No fade class and no deferred redraw: the new series is applied in the same turn.
    await expect(wrap).not.toHaveClass(/is-swapping/);
  });

  test('moves the quest readout with the keyboard', async ({ page }) => {
    await page.goto(PATH);
    const readout = page.locator('[data-gh-quest-readout]');
    await expect(readout).toContainText('Tidewatch');

    const first = page.locator('[data-quest-index="0"]');
    await first.focus();
    await expect(readout).toContainText('Harbor Index');
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-quest-index="1"]')).toBeFocused();
    await expect(readout).toContainText('Signal Lab');
  });

  test('has no horizontal overflow at 390 px', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'checked at the mobile viewport');
    await page.goto(PATH);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
