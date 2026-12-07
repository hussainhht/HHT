import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/guidely/';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function openExplorer(page: Page) {
  await page.goto(ROUTE);
  const explorer = page.getByTestId('pipeline-explorer');
  await explorer.scrollIntoViewIfNeeded();
  await expect(explorer).toHaveAttribute('data-ready', 'true');
  await expect(explorer).toHaveAttribute('data-building', 'false');
  return explorer;
}

test.describe('Guidely world', () => {
  test('loads with the simulation label, status and dataset counts, without console errors', async ({ page }) => {
    const errors = collectErrors(page);
    const explorer = await openExplorer(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Guidely' })).toBeVisible();
    await expect(page.getByText('In development').first()).toBeVisible();
    await expect(explorer.getByRole('note')).toContainText(
      'Simplified browser model — hashed TF-IDF / BM25 retrieval, extractive answers, no LLM. Guidely itself is in development.',
    );
    await expect(explorer).toHaveAttribute('data-builder', 'worker');
    for (const count of ['454', '395', '120', '200']) {
      await expect(page.locator('.gu-table td.gu-table__num', { hasText: count })).toHaveCount(1);
    }
    expect(errors).toEqual([]);
  });

  test('a preset question yields a cited answer that highlights its source sentence', async ({ page }) => {
    const errors = collectErrors(page);
    const explorer = await openExplorer(page);

    await explorer.getByRole('radio', { name: /MW-1042 latency spike/ }).click();
    const answer = explorer.locator('.gx-answer');
    const cite = answer.getByRole('button', { name: /^Citation 1:/ }).first();
    await expect(cite).toBeVisible();
    await cite.click();
    await expect(cite).toHaveAttribute('aria-current', 'true');
    await expect(explorer.locator('.gx-doc mark[data-active="true"]').first()).toBeVisible();
    await expect(explorer.locator('.gx-doc__title')).toContainText('MW-1042');
    await expect(explorer.locator('.gx-table tbody tr[data-kept="true"]')).toHaveCount(4);
    expect(errors).toEqual([]);
  });

  test('refuses an unanswerable question', async ({ page }) => {
    const explorer = await openExplorer(page);
    await explorer.getByRole('radio', { name: /Tokyo cafeteria/ }).click();
    await expect(explorer.locator('.gx-refusal')).toContainText('Not enough context in the knowledge base');
    await expect(explorer.locator('.gx-answer .gx-cite')).toHaveCount(0);

    await explorer.getByLabel('Question', { exact: true }).fill('zebra xylophone quasar');
    await explorer.getByLabel('Question', { exact: true }).press('Enter');
    await expect(explorer.locator('.gx-refusal')).toBeVisible();
  });

  test('is operable by keyboard: free text, mode, preset arrows, chunk size', async ({ page }) => {
    const errors = collectErrors(page);
    const explorer = await openExplorer(page);

    const input = explorer.getByLabel('Question', { exact: true });
    await input.fill('How are LedgerFlow webhooks signed?');
    await input.press('Enter');
    await expect(explorer.locator('.gx-answer__q')).toContainText('LedgerFlow webhooks');
    await expect(explorer.locator('.gx-answer .gx-cite').first()).toBeVisible();

    const hybrid = explorer.getByRole('radio', { name: 'Hybrid' });
    await hybrid.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(explorer.getByRole('radio', { name: 'BM25' })).toHaveAttribute('aria-checked', 'true');
    await expect(explorer.getByRole('radio', { name: 'BM25' })).toBeFocused();

    const first = explorer.getByRole('radio', { name: /Vacation days/ });
    await first.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await expect(explorer.locator('.gx-answer__q')).toContainText('MFA');

    /* Focusing a citation is enough to highlight its sentence. */
    const cite = explorer.locator('.gx-answer .gx-cite').first();
    await cite.focus();
    await expect(explorer.locator('.gx-doc mark[data-active="true"]').first()).toBeVisible();

    const count = explorer.getByTestId('chunk-count');
    const before = Number(await count.textContent());
    const slider = explorer.getByRole('slider', { name: /Chunk size/ });
    await slider.focus();
    await page.keyboard.press('Home');
    await expect(explorer).toHaveAttribute('data-building', 'false');
    await expect.poll(async () => Number(await count.textContent())).toBeGreaterThan(before);
    await expect(explorer.getByTestId('build-ms')).toContainText('ms');
    expect(errors).toEqual([]);
  });

  test('reduced motion shows the finished pipeline immediately', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const explorer = await openExplorer(page);
    await explorer.getByRole('radio', { name: /Horizon RPO/ }).click();
    await expect(explorer.locator('.gx-rail__item[data-state="done"]')).toHaveCount(6, { timeout: 300 });
  });

  test('has no horizontal overflow at 390 px and no serious accessibility violations', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openExplorer(page);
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
    /* Playwright's text engine skips <noscript>, so address the fallback by selector. */
    const fallback = page.locator('.demo__fallback');
    await expect(fallback).toBeVisible();
    await expect(fallback.locator('p').first()).toBeVisible();
    await expect(page.getByTestId('pipeline-explorer')).toBeHidden();
    await context.close();
  });
});
