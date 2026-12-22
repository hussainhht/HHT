import { expect, test, type Page } from '@playwright/test';
import { stepWalk, turnWalk, WALK_EYE_HEIGHT, WALK_MAX_STEP, WALK_SPAWN, type WalkPose } from '../../src/lib/room/walk-physics';

// Authored monitor screen centre and the runtime's mouse-look radians per pixel (sensitivity 1).
const MONITOR = { x: 1.15, y: 1.15, z: -3.33 };
const LOOK_PER_PIXEL = 0.002;

/** Mouse movement (px) that turns `pose` to look at the monitor screen centre. */
function lookAtMonitor(pose: WalkPose) {
  const across = pose.x - MONITOR.x;
  const depth = pose.z - MONITOR.z;
  const yaw = Math.atan2(across, depth);
  const pitch = Math.atan2(MONITOR.y - WALK_EYE_HEIGHT, Math.hypot(across, depth));
  return { x: Math.round((pose.yaw - yaw) / LOOK_PER_PIXEL), y: Math.round((pose.pitch - pitch) / LOOK_PER_PIXEL) };
}

/**
 * Move a locked mouse by exact amounts. Headless Chromium on Linux reports injected moves under
 * pointer lock as cancelling +/- movement pairs, so page.mouse cannot turn the camera there.
 * The event still goes through the runtime's real mouse-look handler.
 */
function lockedMouseMove(page: Page, { x, y }: { x: number; y: number }): Promise<void> {
  return page.evaluate(([movementX, movementY]) => {
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX, movementY }));
  }, [x, y] as const);
}

/** Resolve after at least `ms` have passed and the page has rendered at least `frames` frames. */
function renderFor(page: Page, ms: number, frames: number): Promise<void> {
  return page.evaluate(([duration, count]) => new Promise<void>((resolve) => {
    const start = performance.now();
    let rendered = 0;
    const tick = (now: number) => {
      rendered += 1;
      if (rendered >= count && now - start >= duration) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), [ms, frames] as const);
}

function pointerLocked(page: Page): Promise<boolean> {
  return page.evaluate(() => document.pointerLockElement?.hasAttribute('data-room-render') ?? false);
}

test('fullscreen walking reaches the live portfolio monitor and releases native pointer lock', async ({ page, isMobile }, info) => {
  test.skip(isMobile, 'First-person pointer lock is exercised on desktop.');
  test.setTimeout(240_000); // software WebGL on CI renders a few frames a second at 1440×900
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  // Chromium 159 reports this on most page changes of the whole site, for example About to Projects.
  const siteWide = 'ViewTransition opt-in disabled';
  page.on('pageerror', (error) => { if (!error.message.includes(siteWide)) errors.push(error.message); });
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

  // Face the authored monitor screen from the walk spawn. It is out of interaction reach here.
  const turn = lookAtMonitor(WALK_SPAWN);
  await lockedMouseMove(page, turn);
  await page.keyboard.press('KeyE');
  await expect(room).toHaveAttribute('data-room-state', 'ready');
  await expect(room).not.toHaveAttribute('data-room-aim', 'monitor');

  // Walk forward until the desk and chair stop the player. The level crosshair only crosses the
  // screen for a fraction of a second on the way, too briefly to poll reliably on slow
  // software-WebGL runners, so the test walks to the deterministic resting pose (computed with the
  // runtime's own physics) and then looks down at the screen, as a visitor would.
  let rest = turnWalk(WALK_SPAWN, -turn.x * LOOK_PER_PIXEL, -turn.y * LOOK_PER_PIXEL);
  for (let step = 0; step < 200; step += 1) rest = stepWalk(rest, { forward: 1, strafe: 0 }, WALK_MAX_STEP);
  await page.keyboard.down('KeyW');
  try {
    // The runtime renders at most 30 FPS and moves at most 0.116 m per frame; the resting pose is
    // under 30 frames away. Waiting for both 3 s and 45 rendered frames covers fast and slow runners.
    await renderFor(page, 3_000, 45);
  } finally {
    await page.keyboard.up('KeyW');
  }
  const look = lookAtMonitor(rest);
  await lockedMouseMove(page, look);
  await expect(room).toHaveAttribute('data-room-aim', 'monitor', { timeout: 12_000 });
  await expect(room.locator('[data-room-hint]')).toHaveText('E · Monitor: selected projects');
  await page.screenshot({ path: info.outputPath('walk-monitor-aim.png') });
  await page.keyboard.press('KeyE');
  await expect.poll(() => pointerLocked(page)).toBe(false);
  await expect(room).toHaveAttribute('data-room-state', 'monitor');
  const screen = page.locator('iframe[title="Projects on the room monitor"]');
  await expect(screen).toHaveAttribute('src', /\/work\/\?embed=1$/);
  await expect(screen.contentFrame().getByRole('heading', { level: 1 })).toHaveAccessibleName('Projects');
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
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Hussain Ali H. Hameed');
  expect(errors).toEqual([]);
});
