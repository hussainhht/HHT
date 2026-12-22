// Speed and download of the built site: node measure.mjs <base> <out.json> [auto]
// With `auto`: only what a first visit gets, on this computer and on a phone profile (CPU 4x slower, 4G network).
// Same presets, view and overlay reading as docs/3d/baseline/before-metrics.json, plus real frame times while the camera moves.
import { chromium, devices } from '@playwright/test';
import fs from 'node:fs';
const [base, out, only] = process.argv.slice(2); const args = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']; const R = { capturedAt: new Date().toISOString(), presets: {}, errors: [] };
const browser = await chromium.launch({ args });
const frames = (page, ms) => page.evaluate((t) => new Promise((done) => {
  const d = []; let last = performance.now(); const start = last;
  const f = (now) => { d.push(now - last); last = now; if (now - start < t) requestAnimationFrame(f); else { d.shift(); d.sort((a, b) => a - b); const q = (p) => +d[Math.floor(d.length * p)].toFixed(1); done({ fps: +(1000 * d.length / d.reduce((a, b) => a + b, 0)).toFixed(1), p50: q(.5), p95: q(.95), p99: q(.99) }); } };
  requestAnimationFrame(f);
}), ms);
async function run(kind, preset, context, slow = false) {
  const page = await (await browser.newContext(context)).newPage(); const bytes = {}; page.on('pageerror', (e) => R.errors.push(`${kind} ${preset}: ${e.message}`));
  // Sizes come from dist/, because a response body is no longer readable once the page has moved on.
  page.on('response', (r) => { const f = `dist${new URL(r.url()).pathname}`, m = f.match(/\/(models|textures)\/room\/|\/(draco)\//); if (m && fs.existsSync(f)) bytes[m[1] ?? m[2]] = (bytes[m[1] ?? m[2]] ?? 0) + fs.statSync(f).size; });
  await page.addInitScript((p) => localStorage.setItem('hht-room-settings-v1', JSON.stringify({ preset: p, motion: false, adaptive: p === 'auto', overlay: true })), preset);
  if (slow) {
    const cdp = await page.context().newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 });
  }
  await page.goto(`${base}/room/`, { waitUntil: 'networkidle' }); const t = Date.now(); await page.click('[data-room-enter]'); await page.waitForSelector('[data-room-state="ready"]', { timeout: 60000 }); const readyMs = Date.now() - t; await page.waitForTimeout(1500);
  R.renderer ??= await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); });
  const still = await frames(page, 2500); const box = await page.locator('[data-room-render] canvas').boundingBox(); const cx = box.x + box.width / 2, cy = box.y + box.height * .4;
  let on = true; const drag = (async () => { await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 0; on; i++) await page.mouse.move(cx + Math.sin(i / 12) * box.width * .3, cy + Math.cos(i / 17) * 30); await page.mouse.up(); })();
  const moving = await frames(page, 3500); on = false; await drag;
  const a = await page.evaluate(() => { const d = document.querySelector('[data-room]').dataset; return { lod: d.roomLod, pr: d.roomPr, passes: d.roomPasses, overlay: document.querySelector('[data-room-performance]').textContent.trim() }; });
  R.presets[`${kind}-${preset}`] = { readyMs, still, moving, kilobytes: Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, Math.round(v / 1024)])), ...a }; console.log(kind, preset, JSON.stringify({ readyMs, still, moving }), a.overlay.replace(/\s+/g, ' ')); await page.close();
}
const calm = { reducedMotion: 'reduce' };
if (only === 'auto') {
  await run('desktop', 'auto', { viewport: { width: 1440, height: 900 } });
  await run('phone-4x-slower', 'auto', { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } }, true);
} else {
for (const p of ['low', 'medium', 'high', 'ultra']) await run('desktop', p, { viewport: { width: 1280, height: 720 }, ...calm });
for (const p of ['low', 'medium']) await run('mobile', p, { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, ...calm });
}
await browser.close(); fs.writeFileSync(out, JSON.stringify(R, null, 1)); console.log('errors', R.errors.length);
