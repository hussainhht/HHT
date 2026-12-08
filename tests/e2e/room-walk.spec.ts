import { expect, test, type Page } from '@playwright/test';

/**
 * First-person walk regression for the Crimson Room.
 *
 * Contract under test (agreed with the room-walk controller):
 *  - `/room/` still loads with no 3D work until the visitor enters; the walk entry is `[data-room-walk-button]`
 *    ("Walk around") and the room reaches `[data-room-state="ready"]`.
 *  - Entering walk mode sets `[data-room-walk="active"]`, takes *native* pointer lock on `[data-room-render]`,
 *    makes the canvas fill the desktop viewport, and the instructions name WASD, E and Esc.
 *  - `[data-room-aim]` carries an interaction id only while a pickable object is inside the centre ray's
 *    reach (~2.1 m). At the spawn point, across the room, the monitor is out of reach; after walking up to
 *    the desk it becomes aimable.
 *  - E opens the monitor exactly like the orbit UI (state `monitor`, `/?embed=1` iframe, real portfolio,
 *    "Back to room") and releases pointer capture; Escape also releases capture.
 *
 * Aiming uses real native pointer lock and real relative mouse deltas: Chromium reports `movementX/Y` as the
 * delta between successive synthetic moves. The walk entry is activated from the keyboard (focus + Enter) so
 * Playwright's virtual cursor is already at the viewport centre — a mouse click on the button would inject one
 * large, uncontrolled first look delta. Synthetic Escape does not trigger the browser's own lock exit, so the
 * controller must also handle Escape and call `exitPointerLock()` itself; that is asserted below.
 *
 * The search constants are deliberately generous: the aim ray only has to cross the monitor once, and the
 * pitch levels are repeated with both signs because the direction of mouse Y is the controller's choice.
 * Tune them here if the integrated spawn point or the look sensitivity moves.
 */

const MOVE_STEP = 28; // px of yaw per look step (≈ 3.5° at 0.0022 rad/px)
const SWEEP_STEPS = 22; // 22 * 28 px ≈ 616 px of yaw to each side
/** At the spawn point the monitor sits a few degrees below the horizon. */
const SPAWN_PITCHES = [-60, 0, 60];
/** While approaching the desk the monitor is 8°–20° below the horizon, whichever way mouse Y is mapped. */
const SEARCH_PITCHES = [
  [-60, 60],
  [-120, 120],
  [-90, 90],
];
const APPROACH_BURSTS = [700, 800, 900]; // ms of held W before each search round
const INTERACTIONS = /^(monitor|laptop|bookshelf|notebook|resume|posters|remote|headphones|neon|lightcube)$/;
/**
 * Until the walk controller is integrated these two tests skip themselves instead of failing the suite. Set
 * ROOM_WALK_REQUIRED=1 (lead integration, CI) to turn a missing walk entry into a failure.
 */
const WALK_REQUIRED = process.env.ROOM_WALK_REQUIRED === '1';

const room = (page: Page) => page.locator('[data-room]');
const walkButton = (page: Page) => page.locator('[data-room-walk-button]');
const walkActive = (page: Page) => page.locator('[data-room-walk="active"]');
const aimElement = (page: Page) => page.locator('[data-room-aim]');
const renderHost = (page: Page) => page.locator('[data-room-render]');
const enterButton = (page: Page) => page.getByRole('button', { name: /Enter 3D Experience/ });

const nextFrame = (page: Page) =>
  page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

function pointerLocked(page: Page): Promise<boolean> {
  return page.evaluate(() => document.pointerLockElement?.hasAttribute('data-room-render') ?? false);
}

/** The id the centre ray is aimed at, if the implementation reports one as valid and in reach. */
function aimedAt(page: Page): Promise<string | null> {
  return page.evaluate(() => document.querySelector('[data-room-aim]')?.getAttribute('data-room-aim') ?? null);
}

async function enterRoom(page: Page): Promise<void> {
  await page.goto('room/');
  await enterButton(page).click();
  await expect(room(page)).toHaveAttribute('data-room-state', 'ready', { timeout: 40_000 });
}

/** Skips on a build without the walk entry; fails once ROOM_WALK_REQUIRED marks the feature as shipped. */
async function requireWalk(page: Page): Promise<boolean> {
  const walking = await startWalk(page);
  if (!walking && !WALK_REQUIRED) test.skip(true, 'First-person walk is not wired into this build yet.');
  expect(walking, 'the walk entry must exist once the controller is integrated').toBe(true);
  return walking;
}

/**
 * Enters walk mode from the keyboard so the pointer starts centred. Returns false when the walk affordance is
 * not wired into this build yet, which keeps the suite green until the controller lands.
 */
async function startWalk(page: Page): Promise<boolean> {
  if ((await walkButton(page).count()) === 0) return false;
  await expect(walkButton(page)).toBeVisible();
  await expect(walkButton(page)).toHaveText(/walk around/i);
  const viewport = page.viewportSize()!;
  await page.mouse.move(Math.round(viewport.width / 2), Math.round(viewport.height / 2));
  await walkButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(walkActive(page).first()).toBeVisible({ timeout: 10_000 });
  await expect.poll(() => pointerLocked(page), { timeout: 10_000 }).toBe(true);
  return true;
}

/** Relative mouse look, keeping the virtual pointer inside the viewport. */
function looker(page: Page) {
  const viewport = page.viewportSize()!;
  const clamp = (value: number, max: number) => Math.min(max - 2, Math.max(1, value));
  let x = Math.round(viewport.width / 2);
  let y = Math.round(viewport.height / 2);
  let pitch = 0;
  let steps = 0;
  return {
    async move(dx: number, dy = 0): Promise<void> {
      x = clamp(x + dx, viewport.width);
      y = clamp(y + dy, viewport.height);
      await page.mouse.move(x, y);
      // The aim raycast refreshes once per drawn frame; a frame every other step halves the wait
      // without letting a 28 px step jump over the monitor, which is at least ~13° wide from the desk.
      steps += 1;
      if (steps % 2 === 0) await nextFrame(page);
    },
    async settle(): Promise<void> {
      await nextFrame(page);
    },
    async setPitch(to: number): Promise<void> {
      await this.move(0, to - pitch);
      pitch = to;
      await this.settle();
    },
  };
}

type Looker = ReturnType<typeof looker>;

/**
 * Turns all the way to one side and, when nothing is found, turns back so facing stays predictable between
 * rounds. Returns true as soon as the wanted id is aimed at.
 */
async function sweep(page: Page, look: Looker, id: string, direction: 1 | -1): Promise<boolean> {
  for (let step = 0; step < SWEEP_STEPS; step += 1) {
    await look.move(direction * MOVE_STEP);
    if ((await aimedAt(page)) === id) return true;
  }
  for (let step = 0; step < SWEEP_STEPS; step += 1) {
    await look.move(-direction * MOVE_STEP);
    if ((await aimedAt(page)) === id) return true;
  }
  return false;
}

/**
 * Approaches the desk in bursts and scans at two pitches per round. Spawn faces across the room, so this
 * converges on the monitor; the last round starts from wherever the previous bursts left the camera.
 */
async function searchFor(page: Page, look: Looker, id: string): Promise<boolean> {
  for (const [round, burst] of APPROACH_BURSTS.entries()) {
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(burst);
    await page.keyboard.up('KeyW');
    await look.settle();
    for (const pitch of SEARCH_PITCHES[round] ?? SEARCH_PITCHES[0]!) {
      await look.setPitch(pitch);
      if (await sweep(page, look, id, 1)) return true;
      if (await sweep(page, look, id, -1)) return true;
    }
  }
  return false;
}

test.describe('crimson room: first-person walk', () => {
  test.skip(({ isMobile }) => isMobile, 'Pointer-lock walk is a desktop experience; the mobile project is covered elsewhere.');
  test.use({ reducedMotion: 'reduce' });

  test('walk mode takes native pointer lock, fills the viewport, and Escape releases it', async ({ page }) => {
    test.slow();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const loaded: string[] = [];
    page.on('request', (request) => loaded.push(request.url()));

    await page.goto('room/');
    // The walk affordance must not pull 3D code in before the visitor asks for it.
    await expect(enterButton(page)).toBeVisible();
    if ((await walkButton(page).count()) > 0) await expect(walkButton(page)).toBeHidden();
    expect(loaded.filter((url) => /\/models\/room\/|\/draco\/|\/three[.-]|\/runtime[.-]/i.test(url))).toEqual([]);
    await expect(page.locator('[data-room-render] canvas')).toHaveCount(0);

    await enterButton(page).click();
    await expect(room(page)).toHaveAttribute('data-room-state', 'ready', { timeout: 40_000 });
    await requireWalk(page);

    // Native capture on the render host, not a synthetic DOM shim.
    expect(await pointerLocked(page)).toBe(true);

    // The walk instructions must teach the whole keyboard set, including how to leave.
    const instructions = await page.locator('[data-room-instructions]').innerText();
    expect(instructions).toMatch(/WASD/i);
    expect(instructions).toMatch(/(^|[^A-Za-z])E([^A-Za-z]|$)/);
    expect(instructions).toMatch(/Esc/i);

    // The canvas grows to the browser viewport, and anything the centre ray reports is a real interaction.
    const fit = await page.evaluate(() => {
      const canvas = document.querySelector('[data-room-render] canvas');
      if (!canvas) return null;
      const box = canvas.getBoundingClientRect();
      return {
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        viewportWidth: document.documentElement.clientWidth,
        viewportHeight: document.documentElement.clientHeight,
      };
    });
    expect(fit).not.toBeNull();
    expect(fit!.left).toBeLessThanOrEqual(1);
    expect(fit!.top).toBeLessThanOrEqual(1);
    expect(fit!.width).toBeGreaterThanOrEqual(fit!.viewportWidth - 1);
    expect(fit!.height).toBeGreaterThanOrEqual(fit!.viewportHeight - 1);
    const centred = await aimedAt(page);
    if (centred !== null) expect(centred).toMatch(INTERACTIONS);

    await page.keyboard.press('Escape');
    await expect.poll(() => pointerLocked(page), { timeout: 10_000 }).toBe(false);
    await expect(walkActive(page)).toHaveCount(0);
    await expect(room(page)).toHaveAttribute('data-room-state', 'ready');
    await expect(renderHost(page).locator('canvas')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the centre aim is bounded by reach and E opens the real monitor from walk mode', async ({ page }) => {
    // Two third-person loads' worth of look sweeps plus the pointer-lock search; the software renderer is slow.
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await enterRoom(page);
    await requireWalk(page);

    // Spawn is near the entrance, facing across the room: the monitor is ~2.9 m away, beyond the ~2.1 m reach.
    const look = looker(page);
    for (const pitch of SPAWN_PITCHES) {
      await look.setPitch(pitch);
      expect(await sweep(page, look, 'monitor', 1), 'the monitor must be out of reach from the spawn point').toBe(false);
      expect(await sweep(page, look, 'monitor', -1), 'the monitor must be out of reach from the spawn point').toBe(false);
    }
    await look.setPitch(0);

    // Walk up to the desk until the centre ray actually reaches the monitor.
    expect(await searchFor(page, look, 'monitor'), 'the monitor never entered the centre ray while approaching the desk').toBe(true);
    await expect(aimElement(page)).toHaveAttribute('data-room-aim', 'monitor');
    expect(await pointerLocked(page)).toBe(true);

    // E behaves like the orbit UI's monitor choice: capture is released, the portfolio opens on the screen.
    await page.keyboard.press('KeyE');
    await expect.poll(() => pointerLocked(page), { timeout: 5_000 }).toBe(false);
    await expect(room(page)).toHaveAttribute('data-room-state', 'monitor', { timeout: 15_000 });
    await expect(walkActive(page)).toHaveCount(0);
    const screen = page.locator('iframe[title="Portfolio on the room monitor"]');
    await expect(screen).toHaveAttribute('src', /\/\?embed=1$/);
    const portfolio = screen.contentFrame();
    await expect(portfolio.getByRole('heading', { level: 1 })).toHaveAccessibleName('Hussain Ali Hassan');
    await expect(portfolio.locator('[data-room-entry]')).toBeHidden();

    await page.getByRole('button', { name: 'Back to room' }).click();
    await expect(screen).toHaveCount(0);
    await expect(room(page)).toHaveAttribute('data-room-state', 'ready');

    // Walk mode must not leave the room stuck behind pointer capture or a viewport overlay.
    await page.keyboard.press('Escape');
    await expect.poll(() => pointerLocked(page), { timeout: 5_000 }).toBe(false);
    await page.getByRole('button', { name: 'Exit 3D' }).click();
    await expect(room(page)).toHaveAttribute('data-room-state', 'idle');

    // Leaving the room still returns to the classic portfolio.
    await page.getByRole('link', { name: 'View Classic Portfolio' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Hussain Ali Hassan');
    expect(errors).toEqual([]);
  });
});
