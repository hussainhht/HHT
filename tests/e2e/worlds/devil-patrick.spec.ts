import { expect, test } from '@playwright/test';

const route = 'work/devil-patrick/';

test('renders the research world and public release link without browser errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  const response = await page.goto(route);
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Devil Patrick', level: 1 })).toBeVisible();
  await expect(page.getByText('26 of 35 reports')).toBeVisible();
  await expect(page.getByRole('link', { name: /play the game/i }))
    .toHaveAttribute('href', 'https://hussainhht.github.io/Devil-Patrick/');
  await expect(page.getByRole('link', { name: /explore griddominion/i })).toBeVisible();
  expect(errors).toEqual([]);
});

test('scrubs with the keyboard, announces milestones and updates bug attribution', async ({ page }) => {
  await page.goto(route);
  const slider = page.getByRole('slider', { name: 'Experiment elapsed time' });
  const timeline = page.locator('dp-experiment');
  await expect(slider).toBeVisible();
  await expect(slider).toHaveAttribute('aria-valuetext', '0:00:00, Experiment start');
  await slider.press('ArrowRight');
  await expect(timeline.locator('[data-live]')).toHaveText('0:01:00, Experiment start');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', '0:00:00, Experiment start');
  await timeline.getByRole('button', { name: /0:55 first playable/i }).click();
  await expect(slider).toHaveAttribute('aria-valuetext', '0:55:00, First playable');
  await expect(timeline.locator('[data-bug-total]')).toHaveText('8');
  await slider.press('End');
  await expect(timeline.locator('[data-live]')).toHaveText('5:12:00, Close-out');
  await expect(timeline.locator('[data-bug-total]')).toHaveText('35');
  await expect(timeline.locator('[data-count-for="different"]')).toHaveText('26');
  await slider.press('Home');
  await expect(timeline.locator('[data-bug-total]')).toHaveText('0');
});

test('offers playback on demand and pauses when motion preference changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(route);
  const timeline = page.locator('dp-experiment');
  await expect(timeline.locator('[data-clock]')).toHaveText('0:00:00');
  await timeline.getByRole('button', { name: 'Play timeline' }).click();
  await expect(timeline.getByRole('button', { name: 'Pause timeline' })).toBeVisible();
  await expect(timeline.locator('[data-clock]')).not.toHaveText('0:00:00');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(timeline.locator('[data-play]')).toBeHidden();
  const slider = page.getByRole('slider', { name: 'Experiment elapsed time' });
  await slider.press('Home');
  await expect(timeline.locator('[data-clock]')).toHaveText('0:00:00');
});

test('fits at 390 px and lets reduced-motion users jump directly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(route);
  const timeline = page.locator('dp-experiment');
  await expect(timeline.getByRole('button', { name: 'Play timeline' })).toHaveCount(0);
  await timeline.getByRole('button', { name: /3:31 independent audit/i }).click();
  await expect(timeline.locator('[data-clock]')).toHaveText('3:31:00');
  await timeline.getByText('Recorded tasks').click();
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Review attempt stopped by provider balance' })).toBeVisible();
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(widths.content).toBeLessThanOrEqual(widths.viewport);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the recorded milestones, task ledger, and final findings', async ({ page }) => {
    await page.goto(route);
    const timeline = page.locator('dp-experiment');
    await expect(timeline.getByRole('slider')).toHaveCount(0);
    await expect(timeline.locator('[data-static-milestone]').filter({ hasText: 'Accepted build' })).toBeVisible();
    await timeline.getByText('Recorded tasks').click();
    await expect(timeline.getByRole('listitem').filter({ hasText: 'Audit the final candidate' })).toBeVisible();
    await expect(page.getByText('26 of 35 reports')).toBeVisible();
  });
});
