import { expect, test } from '@playwright/test';

const WORLD_ROUTE = 'work/null-pointer-forum/';

test.describe('Null Pointer Forum world', () => {
  test('loads cleanly, steps through requests and session guards by keyboard, and updates narration', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(WORLD_ROUTE);
    await expect(page.getByRole('heading', { level: 1, name: 'Null Pointer' })).toBeVisible();
    await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(20, 10, 26)');
    await expect(page.getByText(/basayed, shalkaabi and Bader Alafoo/)).toBeVisible();

    const stepper = page.locator('[data-np-stepper]');
    await stepper.scrollIntoViewIfNeeded();

    const narration = stepper.locator('[data-np-narration]');
    const counter = stepper.locator('[data-np-counter]');

    // Select POST /create-post and verify step 1
    const createReqBtn = stepper.locator('[data-np-req="create-post"]');
    await createReqBtn.click();
    await createReqBtn.focus();
    await expect(counter).toHaveText('STEP 1 / 7');
    await expect(stepper.locator('[data-np-node="http"]')).toHaveAttribute('data-primary', '');

    const firstNarration = await narration.textContent();

    // Step forward via keyboard ArrowRight
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveText('STEP 2 / 7');
    await expect(narration).not.toHaveText(firstNarration ?? '');
    await expect(narration).toContainText('session_id');
    await expect(stepper.locator('[data-np-node="api"]')).toHaveAttribute('data-primary', '');

    // Advance to step 5 (Parameterized SQLite)
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveText('STEP 5 / 7');
    await expect(stepper.locator('[data-np-node="query"]')).toHaveAttribute('data-primary', '');
    await expect(stepper.locator('[data-np-node="db"]')).toHaveAttribute('data-active', '');
    await expect(stepper.locator('[data-np-sql]')).toContainText('INSERT INTO posts');
    await expect(stepper.locator('[data-np-rows-count]')).toContainText('4 queries');

    // Step backward via ArrowLeft
    await page.keyboard.press('ArrowLeft');
    await expect(counter).toHaveText('STEP 4 / 7');
    await expect(stepper.locator('[data-np-node="svc"]')).toHaveAttribute('data-primary', '');

    // Switch to No session cookie guard branch -> 3-step redirect to /login
    await stepper.locator('[data-np-guard="fail"]').click();
    await expect(counter).toHaveText('STEP 1 / 3');
    await expect(stepper.locator('[data-np-guard-banner]')).toContainText('303 See Other → /login');
    await stepper.locator('[data-np-guard="fail"]').focus();
    await page.keyboard.press('End');
    await expect(counter).toHaveText('STEP 3 / 3');
    await expect(stepper.locator('[data-np-res-headers]')).toContainText('Location: /login');
    await expect(stepper.locator('[data-np-rows]')).toContainText('0 SQLite rows touched');

    expect(errors).toEqual([]);
  });

  test('switches language category themes via keyboard radio group and updates card CSS variables', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(WORLD_ROUTE);

    const demo = page.locator('#np-category-demo');
    await demo.scrollIntoViewIfNeeded();

    const card = demo.locator('[data-np-theme-card]');
    const readAccent = () =>
      card.evaluate((el) => getComputedStyle(el).getPropertyValue('--lang-accent').trim().toLowerCase());

    await expect.poll(readAccent).toBe('#00d4ff');

    const goRadio = demo.locator('input[name="np-category-theme"][value="golang"]');
    await expect(goRadio).toBeChecked();
    await goRadio.focus();

    // Keyboard ArrowRight switches Go -> Python (#3776ab) -> JavaScript (#f7df1e)
    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('input[name="np-category-theme"][value="python"]')).toBeChecked();
    await expect.poll(readAccent).toBe('#3776ab');

    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('input[name="np-category-theme"][value="javascript"]')).toBeChecked();
    await expect.poll(readAccent).toBe('#f7df1e');
    await expect(demo.locator('[data-np-cat-route]')).toHaveText('/category/javascript');

    // Reset button restores Go (#00d4ff)
    await demo.locator('[data-demo-reset]').click();
    await expect(goRadio).toBeChecked();
    await expect.poll(readAccent).toBe('#00d4ff');

    expect(errors).toEqual([]);
  });

  test('honours reduced motion and fits 390px mobile viewport without horizontal overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(WORLD_ROUTE);

    await expect(page.locator('html')).not.toHaveClass(/js-motion/);
    const card = page.locator('[data-np-theme-card]');
    const transitionSeconds = await card.evaluate((el) => Number.parseFloat(getComputedStyle(el).transitionDuration));
    expect(transitionSeconds).toBeLessThanOrEqual(0.001);

    // Interactive stepper remains usable under reduced motion
    const nextBtn = page.locator('[data-np-next]');
    await nextBtn.click();
    await expect(page.locator('[data-np-counter]')).toHaveText('STEP 2 / 7');

    const dims = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(dims.innerWidth).toBe(390);
    expect(dims.overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});
