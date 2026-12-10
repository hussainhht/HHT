#!/usr/bin/env node
/**
 * Capture real browser WebGL screenshots and measured performance metrics for Crimson Room.
 *   node 3d-source/scripts/qa/capture_browser.mjs [baseURL]
 * Requires a preview server (default http://localhost:4399/).
 */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const base = (process.argv[2] ?? 'http://localhost:4399/').replace(/\/?$/, '/');
const outDir = resolve('docs/3d-room/renders');
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
});

const metrics = {
  capturedAt: new Date().toISOString(),
  baseURL: base,
  renderer: '',
  presets: {},
  consoleErrors: [],
  pageErrors: [],
};

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => metrics.pageErrors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') metrics.consoleErrors.push(m.text()); });

  const t0 = Date.now();
  await page.goto(`${base}room/`, { waitUntil: 'networkidle' });
  const tClick = Date.now();
  await page.getByRole('button', { name: /Enter 3D Experience/ }).click();
  await page.locator('[data-room][data-room-state="ready"]').waitFor({ timeout: 45_000 });
  const tReady = Date.now();
  metrics.initialLoadMs = tReady - tClick;
  metrics.pageLoadMs = tClick - t0;

  metrics.renderer = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'none';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  });

  // Ensure performance overlay is enabled so we read real runtime metrics per preset
  const root = page.locator('[data-room]');
  const stage = page.locator('[data-room-stage]');
  const openSettings = page.getByRole('button', { name: 'Graphics settings' });
  const dialog = page.getByRole('dialog', { name: 'Graphics settings' });

  for (const preset of ['low', 'medium', 'high', 'ultra']) {
    await openSettings.click();
    await dialog.locator('select[name="preset"]').selectOption(preset);
    await dialog.locator('select[name="overlay"]').selectOption('true');
    const tApply = Date.now();
    await dialog.getByRole('button', { name: 'Apply' }).click();
    await dialog.getByText('Graphics settings applied.').waitFor({ timeout: 45_000 });
    const applyMs = Date.now() - tApply;
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.waitForTimeout(2600);
    const attrs = await root.evaluate((el) => ({
      preset: el.getAttribute('data-room-preset'),
      lod: el.getAttribute('data-room-lod'),
      model: el.getAttribute('data-room-model'),
      texture: el.getAttribute('data-room-texture'),
      tex: el.getAttribute('data-room-tex'),
      lightingMode: el.getAttribute('data-room-lighting-mode'),
      atlases: el.getAttribute('data-room-atlases'),
      pr: el.getAttribute('data-room-pr'),
      aa: el.getAttribute('data-room-aa-active'),
      passes: el.getAttribute('data-room-passes'),
      hiddenDetail: el.getAttribute('data-room-hidden-detail'),
      overlayText: document.querySelector('[data-room-performance]')?.textContent?.trim() ?? '',
    }));
    metrics.presets[preset] = { applyMs, ...attrs };
    // Hide overlay for clean visual comparison screenshot
    await page.evaluate(() => {
      const p = document.querySelector('[data-room-performance]');
      if (p) p.style.visibility = 'hidden';
    });
    await stage.screenshot({ path: resolve(outDir, `browser-hero-${preset}.png`) });
    await page.evaluate(() => {
      const p = document.querySelector('[data-room-performance]');
      if (p) p.style.visibility = '';
    });
    console.log(`[qa] ${preset}: ${attrs.overlayText} (${attrs.model}, tex=${attrs.tex}, lighting=${attrs.lightingMode})`);
  }

  // Switch back to High with overlay hidden for interaction views
  await openSettings.click();
  await dialog.locator('select[name="preset"]').selectOption('high');
  await dialog.locator('select[name="overlay"]').selectOption('false');
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await dialog.getByText('Graphics settings applied.').waitFor({ timeout: 45_000 });
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.waitForTimeout(600);

  // Clean full-page hero screenshot (desktop)
  await page.screenshot({ path: resolve(outDir, 'browser-page-desktop.png') });

  // Bookshelf view
  const objectsBtn = page.getByRole('button', { name: 'Objects', exact: true });
  const objectsDlg = page.getByRole('dialog', { name: 'Objects' });
  await objectsBtn.click();
  await objectsDlg.locator('[data-object="bookshelf"]').click();
  await page.waitForTimeout(500);
  await page.getByRole('dialog', { name: 'Education' }).getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(400);
  await stage.screenshot({ path: resolve(outDir, 'browser-shelf.png') });

  // Desk view (via notebook)
  await objectsBtn.click();
  await objectsDlg.locator('[data-object="notebook"]').click();
  await page.waitForTimeout(500);
  await page.getByRole('dialog', { name: 'About' }).getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(400);
  await stage.screenshot({ path: resolve(outDir, 'browser-desk.png') });

  // Monitor live portfolio interaction view
  await objectsBtn.click();
  await objectsDlg.locator('[data-object="monitor"]').click();
  await page.locator('[data-room][data-room-state="monitor"]').waitFor({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  await stage.screenshot({ path: resolve(outDir, 'browser-monitor.png') });
  await page.getByRole('button', { name: 'Back to room' }).click();
  await page.locator('[data-room][data-room-state="ready"]').waitFor({ timeout: 15_000 });

  // Lighting remote live re-tint proof (blue LEDs)
  await page.getByRole('button', { name: 'Reset view' }).click();
  await page.waitForTimeout(400);
  await objectsBtn.click();
  await objectsDlg.locator('[data-object="remote"]').click();
  const lightingDlg = page.getByRole('dialog', { name: 'Lighting' });
  await lightingDlg.getByLabel('LED colour').selectOption('#6ba5ff');
  await page.waitForTimeout(500);
  await lightingDlg.getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(400);
  await stage.screenshot({ path: resolve(outDir, 'browser-lighting-blue.png') });

  await ctx.close();

  // Mobile viewport test (390x844)
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const mpage = await mctx.newPage();
  await mpage.goto(`${base}room/`, { waitUntil: 'networkidle' });
  await mpage.getByRole('button', { name: /Enter 3D Experience/ }).tap();
  await mpage.locator('[data-room][data-room-state="ready"]').waitFor({ timeout: 45_000 });
  await mpage.waitForTimeout(800);
  await mpage.screenshot({ path: resolve(outDir, 'browser-mobile.png') });
  metrics.mobile = await mpage.locator('[data-room]').evaluate((el) => ({
    preset: el.getAttribute('data-room-preset'),
    lod: el.getAttribute('data-room-lod'),
    model: el.getAttribute('data-room-model'),
    tex: el.getAttribute('data-room-tex'),
    lightingMode: el.getAttribute('data-room-lighting-mode'),
    pr: el.getAttribute('data-room-pr'),
  }));
  await mctx.close();

  await writeFile(resolve('docs/3d-room/qa-metrics.json'), `${JSON.stringify(metrics, null, 2)}\n`);
  console.log('[qa] wrote docs/3d-room/qa-metrics.json');
} finally {
  await browser.close();
}
