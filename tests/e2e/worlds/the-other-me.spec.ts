import { expect, test } from '@playwright/test';

test.describe('The Other Me world', () => {
  test('loads without console errors, moves time seam via keyboard, and updates causality diagram', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('work/the-other-me/');
    await expect(page.getByRole('heading', { level: 1, name: /The Other Me/i })).toBeVisible();

    const seam = page.locator('[data-om-seam]');
    await seam.scrollIntoViewIfNeeded();

    const handle = seam.locator('[data-om-handle]');
    await expect(handle).toHaveAttribute('role', 'slider');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 60% · Future 40%');

    const initialAccent = (await seam.locator('[data-om-blend="accent"]').textContent())?.trim();

    await handle.focus();
    await page.keyboard.press('ArrowRight');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 65% · Future 35%');

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 55% · Future 45%');

    await page.keyboard.press('Home');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 0% · Future 100%');
    await expect(seam.locator('[data-om-blend="accent"]')).toHaveText('#86C9D1');

    await page.keyboard.press('End');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 100% · Future 0%');
    await expect(seam.locator('[data-om-blend="accent"]')).toHaveText('#E4BF7F');
    expect(initialAccent).not.toBe('#E4BF7F');

    // Causality diagram keyboard focus/activation updates explanation readout
    const causality = page.locator('[data-om-causality]');
    await causality.scrollIntoViewIfNeeded();
    const secondLink = causality.locator('[data-om-link-id="frequency-lock"]');
    await secondLink.focus();
    await page.keyboard.press('Enter');
    await expect(causality.locator('[data-om-c-title]')).toContainText('L1-B — 67 MHz / 70% waveform lock');

    // Team credit & AI-assisted chip present
    await expect(page.getByText(/Bader Alafoo/i).first()).toBeVisible();
    await expect(page.locator('.chip--ai', { hasText: /AI-assisted/i }).first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('respects reduced motion and has no horizontal overflow at 390px', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('work/the-other-me/');

    const seam = page.locator('[data-om-seam]');
    await seam.scrollIntoViewIfNeeded();

    const handle = seam.locator('[data-om-handle]');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuetext', 'Past 55% · Future 45%');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
