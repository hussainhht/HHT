import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTE = 'work/guidely/';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => {
    // Chromium headless fires a benign ViewTransition abort on MPA navigation when opt-in settles late
    if (/ViewTransition opt-in disabled/i.test(e.message)) return;
    errors.push(e.message);
  });
  return errors;
}

test.describe('Guidely flagship case study', () => {
  test('renders real Guidely content, verified stats, and zero obsolete simulation copy', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: 'Guidely' })).toBeVisible();
    await expect(page.locator('a[href="https://github.com/hussainhht/Guidely"]').first()).toBeVisible();
    await expect(page.locator('.gd-stat-card')).toHaveCount(4);

    // Ensure old outdated content is completely gone
    const bodyText = await page.locator('main').innerText();
    expect(bodyText).not.toMatch(/Meridian Works/i);
    expect(bodyText).not.toMatch(/Simplified browser model/i);
    expect(bodyText).not.toMatch(/No public repository/i);

    // Verify Dr. Hussain AI Technologies synthetic disclosure and headline facts
    expect(bodyText).toContain('Dr. Hussain AI Technologies');
    expect(bodyText).toContain('91.7%');
    expect(bodyText).toContain('386');
    expect(bodyText).toContain('120');
    expect(bodyText).toContain('synthetic');

    expect(errors).toEqual([]);
  });

  test('product showcase opens screenshots in an accessible lightbox and supports navigation', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const showcase = page.getByTestId('product-showcase');
    await showcase.scrollIntoViewIfNeeded();
    await expect(showcase).toHaveAttribute('data-hydrated', 'true');
    await expect(showcase.locator('.gd-shot-card')).toHaveCount(6);

    const firstTrigger = showcase.getByRole('button', { name: /Expand screenshot:/ }).first();
    await firstTrigger.click();

    const dialog = showcase.locator('dialog.gd-lightbox');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('1 / 6');

    await dialog.getByRole('button', { name: 'Next screenshot' }).click();
    await expect(dialog).toContainText('2 / 6');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('interactive system architecture inspector updates on component selection', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const arch = page.getByTestId('architecture-explorer');
    await arch.scrollIntoViewIfNeeded();
    await expect(arch).toHaveAttribute('data-hydrated', 'true');

    const inspector = page.getByTestId('arch-inspector');
    await expect(inspector).toContainText('Hybrid Retrieval & Fusion Engine');

    await arch.getByRole('button', { name: 'ChromaDB & Published Snapshot Store', exact: true }).click();
    await expect(inspector).toContainText('ChromaDB & Published Snapshot Store');
    await expect(inspector).toContainText('backend/indexing/vector_store.py');
    expect(errors).toEqual([]);
  });

  test('interactive RAG pipeline switches workflows and steps through stages', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const pipeline = page.getByTestId('rag-pipeline');
    await pipeline.scrollIntoViewIfNeeded();
    await expect(pipeline).toHaveAttribute('data-hydrated', 'true');

    const detail = page.getByTestId('pipeline-stage-detail');
    await expect(detail).toContainText('Document Ingestion & Allowlist');

    await pipeline.getByRole('button', { name: /Next stage/ }).click();
    await expect(detail).toContainText('Overlapping Token Chunking');

    await pipeline.getByRole('tab', { name: /Retrieval & Generation Workflow/ }).click();
    await expect(detail).toContainText('Query Validation & Effort Resolution');

    await pipeline.getByRole('button', { name: /Weighted RRF Fusion/ }).click();
    await expect(detail).toContainText('backend/retrieval/fusion.py');
    expect(errors).toEqual([]);
  });

  test('AI model comparator filters models and evaluation charts switch views', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(ROUTE, { waitUntil: 'networkidle' });

    const models = page.getByTestId('model-comparator');
    await models.scrollIntoViewIfNeeded();
    await expect(models).toHaveAttribute('data-hydrated', 'true');
    await expect(models.locator('.gd-model-card')).toHaveCount(6);

    await models.getByRole('tab', { name: /Embedding Models/ }).click();
    await expect(models.locator('.gd-model-card')).toHaveCount(3);

    await models.getByRole('tab', { name: /Local LLM/ }).click();
    await expect(models.locator('.gd-model-card')).toHaveCount(1);
    await expect(models).toContainText('qwen3:4b-instruct');

    const evalSection = page.getByTestId('evaluation-charts');
    await evalSection.scrollIntoViewIfNeeded();
    await expect(evalSection).toHaveAttribute('data-hydrated', 'true');
    await expect(evalSection).toContainText('91.7%');
    await expect(evalSection).toContainText('Missed');
    await expect(evalSection).toContainText('Human review open');

    await evalSection.getByRole('tab', { name: /CPU Latency/ }).click();
    await expect(evalSection).toContainText('0.42 ms median');
    expect(errors).toEqual([]);
  });

  test('navigates cleanly from homepage Selected Work to /work/guidely/', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('', { waitUntil: 'networkidle' });

    const guidelyLink = page.getByRole('link', { name: /Read the case study for Guidely/i });
    await expect(guidelyLink).toBeVisible();
    await Promise.all([page.waitForURL(/\/work\/guidely\/?$/), guidelyLink.click()]);
    await expect(page.getByRole('heading', { level: 1, name: 'Guidely' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  for (const vp of [
    { name: 'mobile', width: 390, height: 844 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1440, height: 900 },
  ]) {
    test(`has zero horizontal overflow and zero serious axe violations at ${vp.name} (${vp.width}px)`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(ROUTE, { waitUntil: 'networkidle' });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `Horizontal overflow at ${vp.width}px`).toBeLessThanOrEqual(0);

      const axe = await new AxeBuilder({ page }).include('main').analyze();
      const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
        `Axe violations at ${vp.width}px`,
      ).toEqual([]);
    });
  }

  test('remains readable with JavaScript disabled', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, ...(baseURL ? { baseURL } : {}) });
    const page = await context.newPage();
    await page.goto(ROUTE);
    await expect(page.getByRole('heading', { level: 1, name: 'Guidely' })).toBeVisible();
    await expect(page.getByTestId('architecture-explorer')).toBeVisible();
    await expect(page.getByTestId('rag-pipeline')).toBeVisible();
    await expect(page.getByTestId('evaluation-charts')).toBeVisible();
    await context.close();
  });
});
