import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WORLD_ROUTE = 'work/null-pointer-forum/';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    if (/ViewTransition opt-in disabled/i.test(err.message)) return;
    errors.push(err.message);
  });
  return errors;
}

test.describe('Null Pointer Forum world', () => {
  test('presents concise case study with team attribution, disclosures, and links', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(WORLD_ROUTE, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: 'Null Pointer' })).toBeVisible();
    await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(20, 10, 26)');

    const repo = 'https://github.com/hussainhht/Forum---A-Programming-Community-Platform';
    const preview = 'https://hussainhht.github.io/Forum---A-Programming-Community-Platform/';
    await expect(page.locator(`main a[href="${repo}"]`).first()).toBeVisible();
    await expect(page.locator(`main a[href="${preview}"]`).first()).toBeVisible();

    const text = await page.locator('main').innerText();
    expect(text).toMatch(/basayed, shalkaabi, and Bader Alafoo/);
    expect(text).toMatch(/created the static preview/i);
    expect(text).toMatch(/No admin or moderation dashboard/i);
    expect(text).not.toMatch(/NP-\d\d/);
    expect(text).not.toMatch(/Sheet \d+/i);
    expect(errors).toEqual([]);
  });

  test('steps through requests and session guards by keyboard and updates narration', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(WORLD_ROUTE);

    const stepper = page.locator('[data-np-stepper]');
    await stepper.scrollIntoViewIfNeeded();

    const narration = stepper.locator('[data-np-narration]');
    const counter = stepper.locator('[data-np-counter]');

    const createReqBtn = stepper.locator('[data-np-req="create-post"]');
    await createReqBtn.click();
    await createReqBtn.focus();
    await expect(counter).toHaveText('STEP 1 / 7');
    await expect(stepper.locator('[data-np-node="http"]')).toHaveAttribute('data-primary', '');

    const firstNarration = await narration.textContent();

    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveText('STEP 2 / 7');
    await expect(narration).not.toHaveText(firstNarration ?? '');
    await expect(narration).toContainText('session_id');
    await expect(stepper.locator('[data-np-node="api"]')).toHaveAttribute('data-primary', '');

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveText('STEP 5 / 7');
    await expect(stepper.locator('[data-np-node="query"]')).toHaveAttribute('data-primary', '');
    await expect(stepper.locator('[data-np-node="db"]')).toHaveAttribute('data-active', '');
    await expect(stepper.locator('[data-np-sql]')).toContainText('INSERT INTO posts');
    await expect(stepper.locator('[data-np-rows-count]')).toContainText('4 queries');

    await page.keyboard.press('ArrowLeft');
    await expect(counter).toHaveText('STEP 4 / 7');
    await expect(stepper.locator('[data-np-node="svc"]')).toHaveAttribute('data-primary', '');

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
    const errors = collectErrors(page);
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

    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('input[name="np-category-theme"][value="python"]')).toBeChecked();
    await expect.poll(readAccent).toBe('#3776ab');

    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('input[name="np-category-theme"][value="javascript"]')).toBeChecked();
    await expect.poll(readAccent).toBe('#f7df1e');
    await expect(demo.locator('[data-np-cat-route]')).toHaveText('/category/javascript');

    await demo.locator('[data-demo-reset]').click();
    await expect(goRadio).toBeChecked();
    await expect.poll(readAccent).toBe('#00d4ff');

    expect(errors).toEqual([]);
  });

  test('renders every gallery screenshot and enlarges it in a keyboard-navigable dialog', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(WORLD_ROUTE, { waitUntil: 'networkidle' });

    const gallery = page.getByTestId('np-gallery');
    await gallery.scrollIntoViewIfNeeded();
    const thumbs = gallery.locator('.np-shot img');
    await expect(thumbs).toHaveCount(3);
    for (const img of await thumbs.all()) {
      await expect(img).toBeVisible();
      expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }

    const links = gallery.getByRole('link', { name: /Enlarge screenshot/ });
    await links.first().click();
    const dialog = gallery.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('1 / 3');

    await dialog.getByRole('button', { name: 'Next screenshot' }).click();
    await expect(dialog).toContainText('2 / 3');
    await page.keyboard.press('ArrowLeft');
    await expect(dialog).toContainText('1 / 3');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(links.first()).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('honours reduced motion, passes axe, and fits mobile viewport without horizontal overflow', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(WORLD_ROUTE, { waitUntil: 'networkidle' });

    await expect(page.locator('html')).not.toHaveClass(/js-motion/);
    const card = page.locator('[data-np-theme-card]');
    const transitionSeconds = await card.evaluate((el) => Number.parseFloat(getComputedStyle(el).transitionDuration));
    expect(transitionSeconds).toBeLessThanOrEqual(0.001);

    const nextBtn = page.locator('[data-np-next]');
    await nextBtn.click();
    await expect(page.locator('[data-np-counter]')).toHaveText('STEP 2 / 7');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const axe = await new AxeBuilder({ page }).include('main').analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    expect(errors).toEqual([]);
  });
});
