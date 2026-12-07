import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/linearlab/';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function openLab(page: Page) {
  await page.goto(ROUTE);
  const lab = page.locator('ll-lab');
  await expect(lab).toHaveAttribute('data-ready', 'true');
  await lab.scrollIntoViewIfNeeded();
  return lab;
}

test.describe('LinearLab world', () => {
  test('loads with the port label, links and exact solution, without console errors', async ({ page }) => {
    const errors = collectErrors(page);
    const lab = await openLab(page);

    await expect(page.getByRole('heading', { level: 1, name: 'LinearLab' })).toBeVisible();
    await expect(lab.locator('.ll-port')).toContainText("TypeScript port of LinearLab's exact engine");
    await expect(lab.locator('.ll-verdict')).toHaveText('Exactly one solution');
    await expect(lab.locator('[data-fact="determinant"]')).toHaveText('−1');
    await expect(page.getByRole('link', { name: /Open the live site/ })).toHaveAttribute(
      'href',
      'https://hussainhht.github.io/LinearLab_/',
    );
    await expect(page.getByRole('link', { name: /Source on GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/hussainhht/LinearLab_',
    );
    await expect(page.getByText('AI-assisted', { exact: true }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('steps through the reduction by keyboard', async ({ page }) => {
    const errors = collectErrors(page);
    const lab = await openLab(page);
    const position = lab.locator('[data-part="position"]');
    const stage = lab.getByRole('group', { name: /Current step/ });

    await stage.focus();
    await page.keyboard.press('ArrowRight');
    await expect(position).toHaveText('Step 1 of 9');
    await expect(lab.locator('[data-part="announce"]')).toContainText('Step 1 of 9. R1 ← (1/2)R1.');
    await page.keyboard.press('ArrowRight');
    await expect(lab.locator('.ll-matrix td.ll-pivot')).toHaveCount(1);
    await expect(lab.locator('.ll-matrix tr[data-role="target"]')).toHaveCount(1);
    await expect(lab.locator('.ll-matrix tr[data-role="source"]')).toHaveCount(1);
    await page.keyboard.press('End');
    await expect(position).toHaveText('Step 9 of 9');
    await expect(lab.locator('[data-part="explanation"]')).toContainText('Reduced row echelon form reached.');
    await page.keyboard.press('ArrowLeft');
    await expect(position).toHaveText('Step 8 of 9');
    await page.keyboard.press('Home');
    await expect(position).toHaveText('Step 0 of 9');

    /* A button that reaches its limit keeps focus. */
    const next = lab.locator('[data-action="next"]');
    await next.focus();
    for (let i = 0; i < 9; i++) await page.keyboard.press('Enter');
    await expect(next).toBeFocused();
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(errors).toEqual([]);
  });

  test('presets change the classification; typing stays exact', async ({ page }) => {
    const lab = await openLab(page);
    const unique = lab.getByRole('radio', { name: 'Unique 3×4' });
    await unique.focus();
    await page.keyboard.press('ArrowRight');
    await expect(lab.locator('.ll-verdict')).toHaveText('Infinitely many solutions');
    await page.keyboard.press('ArrowRight');
    await expect(lab.locator('.ll-verdict')).toHaveText('No solution');

    await lab.getByRole('radio', { name: 'Two lines' }).check();
    await expect(lab.locator('.ll-plot__svg line[data-line]')).toHaveCount(2);
    await expect(lab.locator('.ll-plot__verdict')).toHaveText('The lines meet at (2, 1).');

    await lab.getByRole('textbox', { name: 'Row 1, constant b' }).fill('0.5');
    await expect(lab.locator('.ll-plot__verdict')).toContainText('(1, 0)');
    await expect(lab.getByRole('textbox', { name: 'Row 1, constant b' })).toBeFocused();
  });

  test('shows an inline error for invalid input and recovers', async ({ page }) => {
    const errors = collectErrors(page);
    const lab = await openLab(page);
    const cell = lab.getByRole('textbox', { name: 'Row 1, column 1' });

    await cell.fill('3/0');
    await expect(cell).toHaveAttribute('aria-invalid', 'true');
    await expect(lab.locator('[data-part="errors"]')).toContainText('Row 1, column 1: The denominator cannot be 0.');
    await expect(lab.locator('[data-part="stale"]')).toBeVisible();
    await expect(lab.locator('[data-action="next"]')).toHaveAttribute('aria-disabled', 'true');

    /* Unfinished typing waits for blur before complaining. */
    await cell.fill('3/');
    await expect(cell).not.toHaveAttribute('aria-invalid', 'true');
    await cell.press('Tab');
    await expect(cell).toHaveAttribute('aria-invalid', 'true');

    await cell.fill('3/4');
    await expect(cell).not.toHaveAttribute('aria-invalid', 'true');
    await expect(lab.locator('[data-part="stale"]')).toBeHidden();
    await expect(lab.locator('[data-action="next"]')).toHaveAttribute('aria-disabled', 'false');
    expect(errors).toEqual([]);
  });

  test('resizes the matrix, toggles augmented and resets', async ({ page }) => {
    const lab = await openLab(page);
    await lab.getByRole('button', { name: 'Add a column' }).click();
    await expect(lab.getByRole('textbox')).toHaveCount(15);
    await lab.getByRole('button', { name: 'Remove a row' }).click();
    await expect(lab.getByRole('textbox')).toHaveCount(10);
    await lab.getByRole('checkbox', { name: /Augmented/ }).uncheck();
    await expect(lab.locator('.ll-verdict')).toHaveText('Reduced row echelon form');
    await page.getByRole('button', { name: 'Reset Exact RREF lab' }).click();
    await expect(lab.getByRole('textbox')).toHaveCount(12);
    await expect(lab.locator('.ll-verdict')).toHaveText('Exactly one solution');
  });

  test('plays only when motion is allowed', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const lab = await openLab(page);
    const play = lab.locator('[data-action="play"]');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await expect(lab.locator('[data-part="position"]')).toHaveText('Step 1 of 9', { timeout: 4000 });
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'false');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(play).toHaveAttribute('aria-disabled', 'true');
    await expect(lab.locator('[data-part="motion"]')).toBeVisible();
    await lab.locator('[data-action="next"]').click();
    await expect(lab.locator('[data-part="position"]')).toHaveText('Step 2 of 9');
  });

  test('has no horizontal overflow at 390 px, even at full size, and no serious violations', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const lab = await openLab(page);
    for (let i = 0; i < 3; i++) {
      await lab.getByRole('button', { name: 'Add a row' }).click();
      await lab.getByRole('button', { name: 'Add a column' }).click();
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const axe = await new AxeBuilder({ page }).include('main').analyze();
    const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });

  test('reads without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, ...(baseURL ? { baseURL } : {}) });
    const page = await context.newPage();
    await page.goto(ROUTE);
    await expect(page.locator('.demo__fallback')).toBeVisible();
    await expect(page.locator('.ll-verdict')).toHaveText('Exactly one solution');
    await expect(page.locator('.ll-transport')).toBeHidden();
    await context.close();
  });
});
