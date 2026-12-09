import { expect, test, type Page } from '@playwright/test';
import { WALK_EYE_HEIGHT, WALK_SPAWN } from '../../src/lib/room/walk-physics';

function pointerLocked(page: Page): Promise<boolean> {
  return page.evaluate(() => document.pointerLockElement?.hasAttribute('data-room-render') ?? false);
}

test('fullscreen walking reaches the live portfolio monitor and releases native pointer lock', async ({ page, isMobile }, info) => {
  test.skip(isMobile, 'First-person pointer lock is exercised on desktop.');
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const room = page.locator('[data-room]');
  const canvas = room.locator('[data-room-render] canvas');
  const walk = room.getByRole('button', { name: 'Walk around' });

  await page.goto('room/');
  await expect(canvas).toHaveCount(0);
  await room.getByRole('button', { name: 'Enter 3D Experience' }).click();
  await expect(room).toHaveAttribute('data-room-state', 'ready', { timeout: 40_000 });
  const viewport = page.viewportSize()!;
  expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height });

  await room.getByRole('button', { name: 'Fullscreen room' }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.hasAttribute('data-room'))).toBe(true);
  const centerX = Math.round(viewport.width / 2);
  const centerY = Math.round(viewport.height / 2);
  await page.mouse.move(centerX, centerY);
  await walk.focus();
  await page.keyboard.press('Enter');
  await expect(room).toHaveAttribute('data-room-walk', 'active');
  expect(await pointerLocked(page)).toBe(true);
  await expect(room.getByText(/WASD to move.*E to interact.*Esc to release mouse/)).toBeVisible();

  // Aim at the authored monitor screen (3.0, 1.18, -3.25) from the walk spawn.
  const across = WALK_SPAWN.x - 3.0;
  const depth = WALK_SPAWN.z + 3.25;
  const yaw = Math.atan2(across, depth);
  const pitch = Math.atan2(1.18 - WALK_EYE_HEIGHT, Math.hypot(across, depth));
  await page.mouse.move(centerX + Math.round((WALK_SPAWN.yaw - yaw) / 0.002),
    centerY + Math.round((WALK_SPAWN.pitch - pitch) / 0.002));
  await page.keyboard.press('KeyE');
  await expect(room).toHaveAttribute('data-room-state', 'ready');
  await expect(room).not.toHaveAttribute('data-room-aim', 'monitor');

  await page.keyboard.down('KeyW');
  try {
    await expect(room).toHaveAttribute('data-room-aim', 'monitor', { timeout: 12_000 });
  } finally {
    await page.keyboard.up('KeyW');
  }
  await expect(room.locator('[data-room-hint]')).toHaveText('E · Portfolio monitor');
  await page.screenshot({ path: info.outputPath('walk-monitor-aim.png') });
  await page.keyboard.press('KeyE');
  await expect.poll(() => pointerLocked(page)).toBe(false);
  await expect(room).toHaveAttribute('data-room-state', 'monitor');
  const screen = page.locator('iframe[title="Portfolio on the room monitor"]');
  await expect(screen).toHaveAttribute('src', /\/\?embed=1$/);
  await expect(screen.contentFrame().getByRole('heading', { level: 1 })).toHaveAccessibleName('Hussain Ali Hassan');
  await page.screenshot({ path: info.outputPath('walk-live-monitor.png') });

  await room.getByRole('button', { name: 'Back to room' }).click();
  await expect(walk).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(room).toHaveAttribute('data-room-walk', 'active');
  await page.keyboard.press('Escape');
  await expect.poll(() => pointerLocked(page)).toBe(false);
  await expect(room).toHaveAttribute('data-room-walk', 'idle');

  await room.getByRole('button', { name: 'Exit 3D' }).click();
  await expect(room).toHaveAttribute('data-room-state', 'idle');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  await room.getByRole('link', { name: 'Back to Classic Portfolio' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Hussain Ali Hassan');
  expect(errors).toEqual([]);
});
