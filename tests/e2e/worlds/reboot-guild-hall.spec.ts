import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PATH = 'work/reboot-guild-hall/';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    if (/ViewTransition opt-in disabled/i.test(error.message)) return;
    errors.push(`pageerror: ${error.message}`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

test.describe('Reboot Guild Hall world', () => {
  test('renders concise case study, disclosures, architecture, and synthetic dashboard without errors', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto(PATH, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: 'Reboot Guild Hall' })).toBeVisible();
    await expect(page.getByText('Sample data · fictional adventurer, no Reboot01 records')).toBeVisible();
    await expect(page.getByRole('img', { name: /Cumulative sample XP over twelve months/ })).toBeVisible();
    await expect(page.getByRole('img', { name: /Audit ring:/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Live app \(Reboot01 sign-in required\)/ }).first()).toHaveAttribute(
      'href',
      'https://hussainali7.netlify.app/',
    );
    await expect(page.locator('main a[href="https://github.com/hussainhht/Reboot-Guild-Hall"]').first()).toBeVisible();
    await expect(page.getByRole('radio', { name: '12 months' })).toBeChecked();

    const text = await page.locator('main').innerText();
    expect(text).toMatch(/Solo project/i);
    expect(text).toMatch(/reuse rights/i);
    expect(text).not.toMatch(/GH-\d\d/);
    expect(text).not.toMatch(/Sheet \d+/i);

    const steps = page.getByTestId('gh-architecture').getByRole('heading', { level: 3 });
    await expect(steps).toHaveText([
      'React login and pages',
      'Reboot01 auth and GraphQL',
      'Profile hook and transforms',
      'Cards and inline SVG',
    ]);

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

    await page.locator('[data-gh-demo] summary', { hasText: 'Chart data' }).click();
    const rows = page.locator('[data-gh-table] tr');
    await expect(rows).toHaveCount(3);
    await expect(page.locator('[data-gh-table]')).toContainText('2026');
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

  test('enlarges the live-app screenshot in a keyboard-dismissible dialog', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(PATH, { waitUntil: 'networkidle' });

    const gallery = page.getByTestId('gh-gallery');
    await gallery.scrollIntoViewIfNeeded();
    const img = gallery.locator('.gh-shot img');
    await expect(img).toBeVisible();
    expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

    const link = gallery.getByRole('link', { name: /Enlarge screenshot/ });
    await link.click();
    const dialog = gallery.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(link).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('applies range changes instantly under reduced motion, passes axe, and avoids overflow', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PATH, { waitUntil: 'networkidle' });

    const wrap = page.locator('[data-gh-chart-wrap]');
    const duration = await wrap.evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(Number.parseFloat(duration)).toBeLessThan(0.02);

    const summary = page.locator('[data-gh-summary]');
    await page.getByRole('radio', { name: '12 months' }).focus();
    await page.keyboard.press('ArrowLeft');
    await expect(summary).toContainText('6 months');
    await expect(wrap).not.toHaveClass(/is-swapping/);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const axe = await new AxeBuilder({ page }).include('main').analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
});
