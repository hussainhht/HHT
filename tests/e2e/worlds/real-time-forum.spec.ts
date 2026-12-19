import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PATH = 'work/real-time-forum/';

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

test.describe('Real-Time Forum world', () => {
  test('loads concise case study, team roles, disclosures, and synthetic clients without errors', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(PATH, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: 'Real-Time Forum' })).toBeVisible();
    await expect(page.getByText('Browser simulation, no server.')).toBeVisible();
    await expect(page.locator('[data-rt-client="mira"]')).toBeVisible();
    await expect(page.locator('[data-rt-client="tomas"]')).toBeVisible();
    await expect(page.locator('[data-rt-client="mira"] [data-rt-window]')).toHaveText('ids 15–24 of 24');

    const repo = 'https://github.com/hussainhht/real-time-forum';
    await expect(page.locator(`main a[href="${repo}"]`).first()).toBeVisible();

    const text = await page.locator('main').innerText();
    expect(text).toMatch(/@NawraaSayed/);
    expect(text).toMatch(/No typing indicators/i);
    expect(text).not.toMatch(/RT-\d\d/);
    expect(text).not.toMatch(/Sheet \d+/i);

    const log = page.locator('[data-rt-frames]');
    await expect(log).toContainText('"type":"connected"');
    await expect(log).toContainText('"ts":"2026-');
    await expect(log).not.toContainText('typing');

    const steps = page.getByTestId('rt-architecture').getByRole('heading', { level: 3 });
    await expect(steps).toHaveText([
      'Chat view',
      'HTTP handlers',
      'Message handler',
      'SQLite database',
      'WebSocket hub',
      'WebSocket client',
    ]);

    expect(errors).toEqual([]);
  });

  test('sends a message with the keyboard to both clients and logs a frame', async ({ page }) => {
    await page.goto(PATH);

    const input = page.getByLabel('Message to Tomas as Mira');
    await input.focus();
    await input.fill('The frame log sees this too.');
    await page.keyboard.press('Enter');

    await expect(page.locator('[data-rt-client="tomas"] .rt-msg__body').last()).toHaveText(
      'The frame log sees this too.',
    );
    await expect(page.locator('[data-rt-client="mira"] .rt-msg__body').last()).toHaveText(
      'The frame log sees this too.',
    );
    const log = page.locator('[data-rt-frames]');
    await expect(log).toContainText('"type":"new_message"');
    await expect(log).toContainText('"from":"mira"');
    await expect(log).toContainText('"to":"tomas"');
    await expect(page.locator('[data-rt-client="mira"] [data-rt-throttle]')).toContainText('Saved id 25');
    await expect(input).toHaveValue('');
  });

  test('counts unread while a pane is closed and clears it on open', async ({ page }) => {
    await page.goto(PATH);
    const tomas = page.locator('[data-rt-client="tomas"]');
    await expect(tomas).toHaveAttribute('data-open', 'true');

    await page.getByRole('button', { name: 'Close pane for Tomas Reed' }).click();
    await expect(tomas).toHaveAttribute('data-open', 'false');

    const input = page.getByLabel('Message to Tomas as Mira');
    await input.fill('While your pane was closed.');
    await input.press('Enter');

    const badge = tomas.locator('[data-rt-unread]');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText('1 unread');

    await tomas.getByRole('button', { name: 'Open conversation' }).click();
    await expect(tomas).toHaveAttribute('data-open', 'true');
    await expect(badge).toBeHidden();
    await expect(tomas.locator('.rt-msg__body').last()).toHaveText('While your pane was closed.');
  });

  test('toggles presence and rejects a send to an offline recipient', async ({ page }) => {
    await page.goto(PATH);
    const tomas = page.locator('[data-rt-client="tomas"]');
    const presence = tomas.locator('[data-rt-presence]');
    await expect(presence).toHaveAttribute('aria-pressed', 'true');

    await presence.click();
    await expect(presence).toHaveAttribute('aria-pressed', 'false');
    await expect(tomas.locator('[data-rt-presence-label]')).toHaveText('Offline');
    await expect(page.locator('[data-rt-frames]')).toContainText('"type":"user_offline"');

    const input = page.getByLabel('Message to Tomas as Mira');
    await input.fill('Are you there?');
    await input.press('Enter');
    await expect(page.locator('[data-rt-frames]')).toContainText('"type":"rejected"');
    await expect(page.locator('[data-rt-client="mira"] [data-rt-note]')).toContainText('offline');
    await expect(input).toHaveValue('Are you there?');

    await presence.click();
    await expect(presence).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-rt-frames]')).toContainText('"type":"user_online"');
  });

  test('pages history by cursor and visibly drops a request inside the throttle', async ({ page }) => {
    await page.goto(PATH);
    const mira = page.locator('[data-rt-client="mira"]');
    const older = mira.locator('[data-rt-older]');
    await expect(mira.locator('[data-rt-window]')).toHaveText('ids 15–24 of 24');

    await older.evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });

    await expect(page.locator('[data-rt-frames]')).toContainText('"type":"throttled"');
    await expect(mira.locator('[data-rt-window]')).toHaveText('ids 5–24 of 24');
    await expect(mira.locator('[data-rt-throttle]')).toContainText('Dropped');
    await expect(mira.locator('.rt-msg__body').first()).toContainText('Page size ten?');

    await page.waitForTimeout(240);
    await older.click();
    await expect(mira.locator('[data-rt-window]')).toHaveText('ids 1–24 of 24');
    await expect(older).toBeDisabled();
    await expect(older.locator('[data-rt-older-label]')).toHaveText('Start of history');
  });

  test('renders both screenshots and enlarges them in a dialog viewer', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(PATH, { waitUntil: 'networkidle' });

    const gallery = page.getByTestId('rt-gallery');
    await gallery.scrollIntoViewIfNeeded();
    const thumbs = gallery.locator('.rt-shot img');
    await expect(thumbs).toHaveCount(2);
    for (const img of await thumbs.all()) {
      await expect(img).toBeVisible();
      expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }

    const links = gallery.getByRole('link', { name: /Enlarge screenshot/ });
    await links.first().click();
    const dialog = gallery.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('1 / 2');
    await dialog.getByRole('button', { name: 'Next screenshot' }).click();
    await expect(dialog).toContainText('2 / 2');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(links.nth(1)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('applies presence changes instantly under reduced motion, passes axe, and avoids overflow', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PATH, { waitUntil: 'networkidle' });

    const duration = await page
      .locator('.rt-btn')
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(Number.parseFloat(duration)).toBeLessThan(0.02);

    await page.locator('[data-rt-client="mira"] [data-rt-presence]').click();
    await expect(page.locator('[data-rt-client="mira"] [data-rt-presence-label]')).toHaveText('Offline');
    await expect(page.locator('[data-rt-frames]')).toContainText('"type":"user_offline"');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const axe = await new AxeBuilder({ page }).include('main').analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
});
